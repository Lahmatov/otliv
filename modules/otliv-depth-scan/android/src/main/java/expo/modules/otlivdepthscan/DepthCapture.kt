package expo.modules.otlivdepthscan

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.media.Image
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Frame
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class DepthCaptureResult(
  val model: File,
  val preview: File?,
  /** x, y, z in centimetres (world axes, y = up), or null when it could not be estimated. */
  val sizeCm: FloatArray?
)

/**
 * Turns one ARCore depth image into a coloured point cloud of whatever is in the centre of the
 * screen: centre crop -> depth band around the median centre depth -> back-projection with the
 * camera intrinsics -> world space (gravity-aligned) -> optional ground removal -> PLY + preview.
 */
object DepthCapture {
  private const val CROP_FRACTION = 0.5f // central 50% of the depth image
  private const val CORE_FRACTION = 0.1f // central 10% used to find the object depth
  private const val MIN_POINTS = 50
  private const val GROUND_TOLERANCE_M = 0.015f

  /**
   * Must be called on the GL thread inside onDrawFrame() with the frame returned by update().
   * Throws NotYetAvailableException when there is no depth image yet; returns null when the
   * centre of the image has no usable depth.
   */
  fun capture(frame: Frame, outputDirectory: File, rotationDegrees: Int): DepthCaptureResult? {
    return frame.acquireDepthImage16Bits().use { depthImage ->
      val cameraImage: Image? = try {
        frame.acquireCameraImage()
      } catch (e: Exception) {
        null // colour is optional
      }
      try {
        process(frame, depthImage, cameraImage, outputDirectory, rotationDegrees)
      } finally {
        cameraImage?.close()
      }
    }
  }

  private fun process(
    frame: Frame,
    depthImage: Image,
    cameraImage: Image?,
    outputDirectory: File,
    rotationDegrees: Int
  ): DepthCaptureResult? {
    val width = depthImage.width
    val height = depthImage.height
    val plane = depthImage.planes[0]
    val buffer = plane.buffer.order(ByteOrder.nativeOrder())
    val rowStride = plane.rowStride
    val pixelStride = plane.pixelStride

    // Depth in millimetres; 0 = no estimate. acquireDepthImage16Bits() uses all 16 bits.
    fun depthAt(x: Int, y: Int): Int = buffer.getShort(y * rowStride + x * pixelStride).toInt() and 0xFFFF

    // 1. Object depth = median depth of the central core.
    val coreHalfW = max(1, (width * CORE_FRACTION / 2).toInt())
    val coreHalfH = max(1, (height * CORE_FRACTION / 2).toInt())
    val coreDepths = ArrayList<Int>()
    for (y in height / 2 - coreHalfH until height / 2 + coreHalfH) {
      for (x in width / 2 - coreHalfW until width / 2 + coreHalfW) {
        val d = depthAt(x, y)
        if (d > 0) coreDepths.add(d)
      }
    }
    if (coreDepths.size < 4) return null
    coreDepths.sort()
    val objectDepth = coreDepths[coreDepths.size / 2]
    val band = (objectDepth * 0.3f).coerceIn(60f, 200f).toInt()
    val nearLimit = objectDepth - band
    val farLimit = objectDepth + band

    // 2. Camera intrinsics scaled to the depth image.
    val intrinsics = frame.camera.textureIntrinsics
    val dims = intrinsics.imageDimensions
    val focal = intrinsics.focalLength
    val principal = intrinsics.principalPoint
    val fx = focal[0] * width / dims[0]
    val fy = focal[1] * height / dims[1]
    val cx = principal[0] * width / dims[0]
    val cy = principal[1] * height / dims[1]
    val pose = frame.camera.pose

    val colors = cameraImage?.let { ColorSampler(frame, it, width, height) }

    // 3. Back-project the centre crop inside the depth band into world space.
    val cropX0 = (width * (1 - CROP_FRACTION) / 2).toInt()
    val cropX1 = (width * (1 + CROP_FRACTION) / 2).toInt()
    val cropY0 = (height * (1 - CROP_FRACTION) / 2).toInt()
    val cropY1 = (height * (1 + CROP_FRACTION) / 2).toInt()
    val xs = ArrayList<Float>()
    val ys = ArrayList<Float>()
    val zs = ArrayList<Float>()
    val rgb = ArrayList<Int>()
    val cameraPoint = FloatArray(3)
    for (y in cropY0 until cropY1) {
      for (x in cropX0 until cropX1) {
        val d = depthAt(x, y)
        if (d == 0 || d < nearLimit || d > farLimit) continue
        val meters = d / 1000f
        cameraPoint[0] = meters * (x - cx) / fx
        cameraPoint[1] = meters * (cy - y) / fy
        cameraPoint[2] = -meters
        val world = pose.transformPoint(cameraPoint)
        xs.add(world[0])
        ys.add(world[1])
        zs.add(world[2])
        rgb.add(colors?.colorAt(x, y) ?: Color.rgb(200, 200, 200))
      }
    }
    if (xs.size < MIN_POINTS) return null

    // 4. Ground removal: if many points sit on one low horizontal level, treat it as the ground.
    val sortedY = ys.sorted()
    val groundY = percentile(sortedY, 0.05f)
    val groundCount = ys.count { it < groundY + GROUND_TOLERANCE_M }
    val hasGround = groundCount > ys.size / 4 && groundCount < ys.size * 9 / 10
    val keep = BooleanArray(xs.size) { i -> !hasGround || ys[i] >= groundY + GROUND_TOLERANCE_M }
    val keptIdx = keep.indices.filter { keep[it] }
    if (keptIdx.size < MIN_POINTS / 2) return null

    // 5. Robust bounding box (2nd–98th percentile on each axis).
    val kx = keptIdx.map { xs[it] }.sorted()
    val ky = keptIdx.map { ys[it] }.sorted()
    val kz = keptIdx.map { zs[it] }.sorted()
    val minX = percentile(kx, 0.02f)
    val maxX = percentile(kx, 0.98f)
    val minZ = percentile(kz, 0.02f)
    val maxZ = percentile(kz, 0.98f)
    val baseY = if (hasGround) groundY else percentile(ky, 0.02f)
    val maxY = percentile(ky, 0.98f)
    val sizeCm = floatArrayOf(
      round1((maxX - minX) * 100f),
      round1(max(0f, maxY - baseY) * 100f),
      round1((maxZ - minZ) * 100f)
    )
    val origin = floatArrayOf((minX + maxX) / 2f, baseY, (minZ + maxZ) / 2f)

    // 6. Write files.
    outputDirectory.mkdirs()
    val stamp = "${System.currentTimeMillis()}"
    val plyFile = File(outputDirectory, "scan-$stamp.ply")
    writePly(plyFile, keptIdx, xs, ys, zs, rgb, origin)

    val previewFile = File(outputDirectory, "scan-$stamp.png")
    val wrotePreview = try {
      writePreview(previewFile, width, height, ::depthAt, nearLimit, farLimit, rotationDegrees)
      true
    } catch (e: Exception) {
      false
    }

    return DepthCaptureResult(plyFile, if (wrotePreview) previewFile else null, sizeCm)
  }

  private fun percentile(sorted: List<Float>, p: Float): Float {
    if (sorted.isEmpty()) return 0f
    val index = ((sorted.size - 1) * p).roundToInt().coerceIn(0, sorted.size - 1)
    return sorted[index]
  }

  private fun round1(value: Float): Float = (value * 10f).roundToInt() / 10f

  /** Binary little-endian PLY point cloud, metres, Y up, centred on the object's base. */
  private fun writePly(
    file: File,
    indices: List<Int>,
    xs: List<Float>,
    ys: List<Float>,
    zs: List<Float>,
    rgb: List<Int>,
    origin: FloatArray
  ) {
    val header = buildString {
      append("ply\n")
      append("format binary_little_endian 1.0\n")
      append("comment Otliv depth scan (metres, Y up)\n")
      append("element vertex ${indices.size}\n")
      append("property float x\n")
      append("property float y\n")
      append("property float z\n")
      append("property uchar red\n")
      append("property uchar green\n")
      append("property uchar blue\n")
      append("end_header\n")
    }
    BufferedOutputStream(FileOutputStream(file)).use { out ->
      out.write(header.toByteArray(Charsets.US_ASCII))
      val record = ByteBuffer.allocate(15).order(ByteOrder.LITTLE_ENDIAN)
      for (i in indices) {
        record.clear()
        record.putFloat(xs[i] - origin[0])
        record.putFloat(ys[i] - origin[1])
        record.putFloat(zs[i] - origin[2])
        val c = rgb[i]
        record.put(Color.red(c).toByte())
        record.put(Color.green(c).toByte())
        record.put(Color.blue(c).toByte())
        out.write(record.array(), 0, 15)
      }
    }
  }

  /** Coloured depth map: in-band pixels coloured near (warm) to far (cool), the rest grey. */
  private fun writePreview(
    file: File,
    width: Int,
    height: Int,
    depthAt: (Int, Int) -> Int,
    nearLimit: Int,
    farLimit: Int,
    rotationDegrees: Int
  ) {
    val pixels = IntArray(width * height)
    val range = max(1, farLimit - nearLimit).toFloat()
    for (y in 0 until height) {
      for (x in 0 until width) {
        val d = depthAt(x, y)
        pixels[y * width + x] = when {
          d == 0 -> Color.BLACK
          d in nearLimit..farLimit -> {
            val t = ((d - nearLimit) / range).coerceIn(0f, 1f)
            Color.HSVToColor(floatArrayOf(t * 240f, 0.85f, 1f))
          }
          else -> {
            val v = (255 - min(255, d / 20)).coerceIn(40, 120)
            Color.rgb(v, v, v)
          }
        }
      }
    }
    val raw = Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888)
    val scale = max(1f, 640f / max(width, height))
    val matrix = Matrix().apply {
      postScale(scale, scale)
      postRotate(rotationDegrees.toFloat())
    }
    val output = Bitmap.createBitmap(raw, 0, 0, width, height, matrix, true)
    FileOutputStream(file).use { out ->
      output.compress(Bitmap.CompressFormat.PNG, 100, out)
    }
    if (output !== raw) output.recycle()
    raw.recycle()
  }

  /**
   * Looks up the camera colour for a depth pixel. The CPU camera image and the depth image cover
   * the same texture area, possibly with a different aspect ratio (as in the ARCore raw depth sample).
   */
  private class ColorSampler(frame: Frame, image: Image, private val depthWidth: Int, private val depthHeight: Int) {
    private val colorWidth = image.width
    private val yPlane = image.planes[0]
    private val uPlane = image.planes[1]
    private val vPlane = image.planes[2]
    private val colorMinY: Int
    private val colorRegionHeight: Int

    init {
      val textureCoords = floatArrayOf(0f, 0f, 0f, 1f, 1f, 0f, 1f, 1f)
      val imageCoords = FloatArray(textureCoords.size)
      frame.transformCoordinates2d(
        Coordinates2d.TEXTURE_NORMALIZED,
        textureCoords,
        Coordinates2d.IMAGE_PIXELS,
        imageCoords
      )
      colorMinY = imageCoords[1].roundToInt()
      val colorMaxY = imageCoords[3].roundToInt()
      colorRegionHeight = abs(colorMaxY - colorMinY).coerceAtLeast(1)
    }

    fun colorAt(x: Int, y: Int): Int {
      val colorX = (x * colorWidth / depthWidth).coerceIn(0, colorWidth - 1)
      val colorY = (colorMinY + y * colorRegionHeight / depthHeight).coerceAtLeast(0)
      return try {
        val yValue = yPlane.buffer.get(colorY * yPlane.rowStride + colorX * yPlane.pixelStride).toInt() and 0xFF
        val uValue = uPlane.buffer.get((colorY / 2) * uPlane.rowStride + (colorX / 2) * uPlane.pixelStride).toInt() and 0xFF
        val vValue = vPlane.buffer.get((colorY / 2) * vPlane.rowStride + (colorX / 2) * vPlane.pixelStride).toInt() and 0xFF
        yuvToRgb(yValue, uValue, vValue)
      } catch (e: IndexOutOfBoundsException) {
        Color.rgb(200, 200, 200)
      }
    }

    private fun yuvToRgb(y: Int, u: Int, v: Int): Int {
      val yf = y / 255f
      val uf = u * 0.872f / 255f - 0.436f
      val vf = v * 1.230f / 255f - 0.615f
      val r = (yf + 1.13983f * vf).coerceIn(0f, 1f)
      val g = (yf - 0.39465f * uf - 0.58060f * vf).coerceIn(0f, 1f)
      val b = (yf + 2.03211f * uf).coerceIn(0f, 1f)
      return Color.rgb((r * 255).toInt(), (g * 255).toInt(), (b * 255).toInt())
    }
  }
}
