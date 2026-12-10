package expo.modules.otlivvision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.media.ExifInterface
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

class CutoutOptions : Record {
  @Field
  val outlinePx: Double = 12.0
}

class OtlivVisionModule : Module() {
  private val executor: ExecutorService by lazy { Executors.newSingleThreadExecutor() }

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "React context is not available", null)

  override fun definition() = ModuleDefinition {
    Name("OtlivVision")

    // ML Kit subject segmentation ships through Google Play services; failures (no Play services,
    // model not downloaded yet) surface as rejections from cutoutSubject().
    Function("isCutoutSupported") {
      return@Function true
    }

    AsyncFunction("cutoutSubject") { imageUri: String, options: CutoutOptions, promise: Promise ->
      val outlinePx = options.outlinePx.coerceIn(0.0, 64.0).toFloat()
      executor.execute {
        try {
          val bitmap = loadUprightBitmap(imageUri)
          segment(bitmap, outlinePx, promise)
        } catch (e: CodedException) {
          promise.reject(e)
        } catch (e: Throwable) {
          promise.reject(CodedException("ERR_CUTOUT", e.message ?: "Subject cut-out failed", e))
        }
      }
    }

    OnDestroy {
      executor.shutdown()
    }
  }

  private fun segment(bitmap: Bitmap, outlinePx: Float, promise: Promise) {
    val options = SubjectSegmenterOptions.Builder()
      .enableForegroundBitmap()
      .build()
    val segmenter = SubjectSegmentation.getClient(options)
    segmenter.process(InputImage.fromBitmap(bitmap, 0))
      .addOnSuccessListener(executor) { result ->
        try {
          val foreground = result.foregroundBitmap
          val sticker = foreground?.let { makeSticker(it, outlinePx) }
          if (sticker == null) {
            promise.resolve(null)
          } else {
            promise.resolve(saveSticker(sticker))
            sticker.recycle()
          }
        } catch (e: Throwable) {
          promise.reject(CodedException("ERR_CUTOUT", e.message ?: "Subject cut-out failed", e))
        } finally {
          segmenter.close()
        }
      }
      .addOnFailureListener(executor) { e ->
        segmenter.close()
        // Typically: Google Play services missing / outdated, or the model is still downloading.
        promise.reject(CodedException("ERR_CUTOUT_UNAVAILABLE", e.message ?: "Subject segmentation is unavailable", e))
      }
  }

  // region Image loading

  /** Decodes file:// or content:// images, downsampled to ≤ MAX_INPUT_SIDE and EXIF-rotated. */
  private fun loadUprightBitmap(imageUri: String): Bitmap {
    val uri = if (imageUri.startsWith("/")) Uri.fromFile(File(imageUri)) else Uri.parse(imageUri)
    val resolver = context.contentResolver

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    // With inJustDecodeBounds decodeStream() returns null and only fills `bounds`.
    val boundsStream = resolver.openInputStream(uri)
      ?: throw CodedException("ERR_IMAGE_LOAD", "Could not open $imageUri", null)
    boundsStream.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      throw CodedException("ERR_IMAGE_LOAD", "Could not decode $imageUri", null)
    }

    var sampleSize = 1
    while (max(bounds.outWidth, bounds.outHeight) / (sampleSize * 2) >= MAX_INPUT_SIDE) {
      sampleSize *= 2
    }
    val decodeOptions = BitmapFactory.Options().apply {
      inSampleSize = sampleSize
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, decodeOptions) }
      ?: throw CodedException("ERR_IMAGE_LOAD", "Could not decode $imageUri", null)

    val orientation = try {
      resolver.openInputStream(uri)?.use {
        ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
      } ?: ExifInterface.ORIENTATION_NORMAL
    } catch (e: Exception) {
      ExifInterface.ORIENTATION_NORMAL
    }

    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> {
        matrix.postRotate(90f)
        matrix.postScale(-1f, 1f)
      }
      ExifInterface.ORIENTATION_TRANSVERSE -> {
        matrix.postRotate(270f)
        matrix.postScale(-1f, 1f)
      }
      else -> return decoded
    }
    val rotated = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
    if (rotated !== decoded) decoded.recycle()
    return rotated
  }

  // endregion

  // region Sticker

  /**
   * Crops the foreground to its visible pixels, scales it so subject + outline ≤ MAX_OUTPUT_SIDE,
   * and draws a white outline by stamping the dilated alpha mask under the subject.
   * Returns null when the foreground is empty.
   */
  private fun makeSticker(foreground: Bitmap, outlinePx: Float): Bitmap? {
    val bounds = opaqueBounds(foreground) ?: return null
    var subject = Bitmap.createBitmap(foreground, bounds[0], bounds[1], bounds[2], bounds[3])

    val pad = ceil(outlinePx).toInt() + 2
    val maxSubjectSide = (MAX_OUTPUT_SIDE - 2 * pad).toFloat()
    val longest = max(subject.width, subject.height)
    if (longest > maxSubjectSide) {
      val scale = maxSubjectSide / longest
      val scaled = Bitmap.createScaledBitmap(
        subject,
        max(1, (subject.width * scale).roundToInt()),
        max(1, (subject.height * scale).roundToInt()),
        true
      )
      if (scaled !== subject) subject.recycle()
      subject = scaled
    }

    val output = Bitmap.createBitmap(subject.width + 2 * pad, subject.height + 2 * pad, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(output)
    val left = pad.toFloat()
    val top = pad.toFloat()

    if (outlinePx > 0f) {
      // ALPHA_8 bitmaps are drawn in the paint colour -> white silhouette.
      val mask = subject.extractAlpha()
      val whitePaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { color = Color.WHITE }
      // Concentric rings of offsets approximate a circular dilation (no gaps for thin parts).
      val rings = listOf(outlinePx, outlinePx * 2f / 3f, outlinePx / 3f).filter { it >= 0.5f }
      for (radius in rings) {
        val steps = max(8, ceil(2 * PI * radius / 1.5).toInt())
        for (i in 0 until steps) {
          val angle = 2 * PI * i / steps
          canvas.drawBitmap(
            mask,
            left + (radius * cos(angle)).toFloat(),
            top + (radius * sin(angle)).toFloat(),
            whitePaint
          )
        }
      }
      mask.recycle()
    }
    canvas.drawBitmap(subject, left, top, Paint(Paint.FILTER_BITMAP_FLAG))
    subject.recycle()
    return output
  }

  /** [left, top, width, height] of pixels with alpha > threshold, or null if none. */
  private fun opaqueBounds(bitmap: Bitmap): IntArray? {
    val width = bitmap.width
    val height = bitmap.height
    val pixels = IntArray(width * height)
    bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
    var minX = width
    var minY = height
    var maxX = -1
    var maxY = -1
    for (y in 0 until height) {
      val row = y * width
      for (x in 0 until width) {
        if ((pixels[row + x] ushr 24) > ALPHA_THRESHOLD) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
    if (maxX < 0) return null
    val w = maxX - minX + 1
    val h = maxY - minY + 1
    // Ignore specks: a "subject" smaller than 1% of the image side is treated as nothing found.
    if (w < min(width, height) / 100 || h < min(width, height) / 100) return null
    return intArrayOf(minX, minY, w, h)
  }

  private fun saveSticker(bitmap: Bitmap): String {
    val directory = File(context.cacheDir, "OtlivVision").apply { mkdirs() }
    val file = File(directory, "sticker-${UUID.randomUUID()}.png")
    FileOutputStream(file).use { out ->
      if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) {
        throw CodedException("ERR_CUTOUT_SAVE", "Could not encode the sticker PNG", null)
      }
    }
    return Uri.fromFile(file).toString()
  }

  // endregion

  companion object {
    private const val MAX_INPUT_SIDE = 2048
    private const val MAX_OUTPUT_SIDE = 1024
    private const val ALPHA_THRESHOLD = 8
  }
}
