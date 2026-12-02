package expo.modules.otlivdepthscan

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.net.Uri
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.Surface
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Config
import com.google.ar.core.Frame
import com.google.ar.core.Session
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import com.google.ar.core.exceptions.NotYetAvailableException
import com.google.ar.core.exceptions.UnavailableApkTooOldException
import com.google.ar.core.exceptions.UnavailableArcoreNotInstalledException
import com.google.ar.core.exceptions.UnavailableDeviceNotCompatibleException
import com.google.ar.core.exceptions.UnavailableSdkTooOldException
import com.google.ar.core.exceptions.UnavailableUserDeclinedInstallationException
import java.io.File
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

/**
 * Full-screen ARCore scanner. Shows the camera feed, a centre reticle, a hint and Done / Cancel.
 * On Done it grabs the next depth image and turns the centre region into a PLY point cloud
 * (see [DepthCapture]). The result goes back to [OtlivDepthScanModule] via setResult().
 */
class DepthScanActivity : Activity(), GLSurfaceView.Renderer {
  private lateinit var surfaceView: GLSurfaceView
  private lateinit var doneButton: Button
  private lateinit var hintView: TextView
  private lateinit var spinner: ProgressBar

  private val backgroundRenderer = CameraBackgroundRenderer()
  private var session: Session? = null
  private var installRequested = false
  private var completed = false

  // Written on the UI thread, read on the GL thread.
  @Volatile private var captureRequested = false
  @Volatile private var captureDeadline = 0L
  @Volatile private var viewportChanged = false
  @Volatile private var viewportWidth = 0
  @Volatile private var viewportHeight = 0

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    setContentView(buildLayout())
  }

  override fun onResume() {
    super.onResume()
    if (completed) return

    if (session == null) {
      try {
        when (ArCoreApk.getInstance().requestInstall(this, !installRequested)) {
          ArCoreApk.InstallStatus.INSTALL_REQUESTED -> {
            // Play Store install flow started; onResume() runs again when it returns.
            installRequested = true
            return
          }
          ArCoreApk.InstallStatus.INSTALLED -> Unit
        }

        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
          requestPermissions(arrayOf(Manifest.permission.CAMERA), CAMERA_PERMISSION_REQUEST)
          return
        }

        val newSession = Session(this)
        if (!newSession.isDepthModeSupported(Config.DepthMode.AUTOMATIC)) {
          newSession.close()
          finishWithError(ERROR_DEPTH_UNSUPPORTED, "This device does not support the ARCore Depth API")
          return
        }
        val config = newSession.config
        config.setDepthMode(Config.DepthMode.AUTOMATIC)
        config.setFocusMode(Config.FocusMode.AUTO)
        config.setUpdateMode(Config.UpdateMode.LATEST_CAMERA_IMAGE)
        newSession.configure(config)
        session = newSession
      } catch (e: UnavailableUserDeclinedInstallationException) {
        // The user chose not to install ARCore: treat as a cancel.
        finishCancelled()
        return
      } catch (e: UnavailableArcoreNotInstalledException) {
        finishWithError("ERR_ARCORE_NOT_INSTALLED", "Google Play Services for AR is not installed")
        return
      } catch (e: UnavailableApkTooOldException) {
        finishWithError("ERR_ARCORE_TOO_OLD", "Google Play Services for AR needs an update")
        return
      } catch (e: UnavailableSdkTooOldException) {
        finishWithError("ERR_ARCORE_SDK_TOO_OLD", "This app's ARCore SDK is too old")
        return
      } catch (e: UnavailableDeviceNotCompatibleException) {
        finishWithError(ERROR_DEPTH_UNSUPPORTED, "This device does not support AR")
        return
      } catch (e: Exception) {
        Log.e(TAG, "Failed to create AR session", e)
        finishWithError("ERR_ARCORE_SESSION", e.message ?: "Failed to create the AR session")
        return
      }
    }

    try {
      session?.resume()
    } catch (e: CameraNotAvailableException) {
      finishWithError("ERR_CAMERA_UNAVAILABLE", "The camera is not available. Try again.")
      return
    }
    surfaceView.onResume()
  }

  override fun onPause() {
    super.onPause()
    // Order matters: stop the GL thread before pausing the session, so onDrawFrame() never calls
    // update() on a paused session.
    if (session != null) {
      surfaceView.onPause()
      session?.pause()
    }
  }

  override fun onDestroy() {
    session?.close()
    session = null
    super.onDestroy()
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {
    finishCancelled()
  }

  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode != CAMERA_PERMISSION_REQUEST) return
    val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
    if (!granted) {
      finishWithError("ERR_CAMERA_PERMISSION", "Camera permission was denied")
    }
    // When granted, onResume() runs again and creates the session.
  }

  // region UI

  private fun buildLayout(): View {
    val root = FrameLayout(this)
    root.setBackgroundColor(Color.BLACK)

    surfaceView = GLSurfaceView(this).apply {
      preserveEGLContextOnPause = true
      setEGLContextClientVersion(2)
      setEGLConfigChooser(8, 8, 8, 8, 16, 0)
      setRenderer(this@DepthScanActivity)
      renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
      setWillNotDraw(false)
    }
    root.addView(surfaceView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))

    val overlay = FrameLayout(this)
    root.addView(overlay, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))

    val header = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(16), dp(12), dp(16), dp(12))
      background = roundedBackground(Color.argb(115, 0, 0, 0), dp(16).toFloat())
    }
    val titleView = TextView(this).apply {
      text = intent.getStringExtra(EXTRA_TITLE) ?: ""
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER_HORIZONTAL
    }
    hintView = TextView(this).apply {
      text = intent.getStringExtra(EXTRA_HINT) ?: ""
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      gravity = Gravity.CENTER_HORIZONTAL
    }
    header.addView(titleView)
    header.addView(hintView)
    overlay.addView(
      header,
      FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP).apply {
        setMargins(dp(16), dp(12), dp(16), 0)
      }
    )

    val reticle = View(this).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setStroke(dp(3), Color.WHITE)
      }
    }
    overlay.addView(reticle, FrameLayout.LayoutParams(dp(44), dp(44), Gravity.CENTER))

    spinner = ProgressBar(this).apply { visibility = View.GONE }
    overlay.addView(spinner, FrameLayout.LayoutParams(dp(56), dp(56), Gravity.CENTER))

    val buttons = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
    }
    val cancelButton = Button(this).apply {
      text = intent.getStringExtra(EXTRA_CANCEL) ?: "Cancel"
      isAllCaps = false
      setOnClickListener { finishCancelled() }
    }
    doneButton = Button(this).apply {
      text = intent.getStringExtra(EXTRA_DONE) ?: "Done"
      isAllCaps = false
      setOnClickListener { requestCapture() }
    }
    buttons.addView(cancelButton, LinearLayout.LayoutParams(0, dp(56), 1f).apply { marginEnd = dp(8) })
    buttons.addView(doneButton, LinearLayout.LayoutParams(0, dp(56), 1f).apply { marginStart = dp(8) })
    overlay.addView(
      buttons,
      FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply {
        setMargins(dp(16), 0, dp(16), dp(16))
      }
    )

    // Keep the overlay clear of the status / navigation bars (edge-to-edge on Android 15+).
    overlay.setOnApplyWindowInsetsListener { view, insets ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      } else {
        @Suppress("DEPRECATION")
        view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
      }
      insets
    }
    return root
  }

  private fun requestCapture() {
    if (captureRequested || completed) return
    doneButton.isEnabled = false
    spinner.visibility = View.VISIBLE
    captureDeadline = SystemClock.elapsedRealtime() + CAPTURE_TIMEOUT_MS
    captureRequested = true
  }

  private fun captureFailedRetryable() {
    // No usable depth yet (e.g. the device has not moved enough). Let the user try again.
    captureRequested = false
    doneButton.isEnabled = true
    spinner.visibility = View.GONE
    hintView.animate().scaleX(1.08f).scaleY(1.08f).setDuration(150).withEndAction {
      hintView.animate().scaleX(1f).scaleY(1f).setDuration(150).start()
    }.start()
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

  private fun roundedBackground(color: Int, radius: Float) = GradientDrawable().apply {
    setColor(color)
    cornerRadius = radius
  }

  // endregion

  // region GLSurfaceView.Renderer (GL thread)

  override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
    GLES20.glClearColor(0f, 0f, 0f, 1f)
    backgroundRenderer.createOnGlThread()
  }

  override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
    GLES20.glViewport(0, 0, width, height)
    viewportWidth = width
    viewportHeight = height
    viewportChanged = true
  }

  override fun onDrawFrame(gl: GL10?) {
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
    val currentSession = session ?: return
    try {
      if (viewportChanged) {
        currentSession.setDisplayGeometry(displayRotation(), viewportWidth, viewportHeight)
        viewportChanged = false
      }
      currentSession.setCameraTextureName(backgroundRenderer.textureId)
      val frame = currentSession.update()
      backgroundRenderer.draw(frame)
      if (captureRequested) {
        tryCapture(currentSession, frame)
      }
    } catch (t: Throwable) {
      Log.e(TAG, "Exception on the GL thread", t)
    }
  }

  private fun tryCapture(currentSession: Session, frame: Frame) {
    val timedOut = SystemClock.elapsedRealtime() > captureDeadline
    if (frame.camera.trackingState != TrackingState.TRACKING) {
      if (timedOut) runOnUiThread { captureFailedRetryable() }
      return
    }
    val result = try {
      DepthCapture.capture(
        frame = frame,
        outputDirectory = File(cacheDir, "OtlivDepthScan"),
        rotationDegrees = cameraToDisplayRotation(currentSession)
      )
    } catch (e: NotYetAvailableException) {
      null
    } catch (e: Exception) {
      Log.e(TAG, "Depth capture failed", e)
      captureRequested = false
      val message = e.message ?: "Depth capture failed"
      runOnUiThread { finishWithError("ERR_DEPTH_CAPTURE", message) }
      return
    }
    if (result == null) {
      if (timedOut) runOnUiThread { captureFailedRetryable() }
      return
    }
    captureRequested = false
    runOnUiThread { finishWithResult(result) }
  }

  private fun displayRotation(): Int {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      display?.rotation ?: Surface.ROTATION_0
    } else {
      @Suppress("DEPRECATION")
      windowManager.defaultDisplay.rotation
    }
  }

  /** Degrees to rotate a camera-sensor image clockwise so it is upright on the display. */
  private fun cameraToDisplayRotation(currentSession: Session): Int {
    return try {
      val cameraManager = getSystemService(CAMERA_SERVICE) as CameraManager
      val characteristics = cameraManager.getCameraCharacteristics(currentSession.cameraConfig.cameraId)
      val sensorOrientation = characteristics.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
      val displayDegrees = when (displayRotation()) {
        Surface.ROTATION_90 -> 90
        Surface.ROTATION_180 -> 180
        Surface.ROTATION_270 -> 270
        else -> 0
      }
      (sensorOrientation - displayDegrees + 360) % 360
    } catch (e: Exception) {
      90
    }
  }

  // endregion

  // region Results

  private fun finishWithResult(result: DepthCaptureResult) {
    if (completed) return
    completed = true
    val data = Intent().apply {
      putExtra(RESULT_MODEL_URI, Uri.fromFile(result.model).toString())
      result.preview?.let { putExtra(RESULT_PREVIEW_URI, Uri.fromFile(it).toString()) }
      result.sizeCm?.let { size ->
        putExtra(RESULT_SIZE_X, size[0].toDouble())
        putExtra(RESULT_SIZE_Y, size[1].toDouble())
        putExtra(RESULT_SIZE_Z, size[2].toDouble())
      }
    }
    setResult(RESULT_OK, data)
    finish()
  }

  private fun finishCancelled() {
    if (completed) return
    completed = true
    setResult(RESULT_CANCELED)
    finish()
  }

  private fun finishWithError(code: String, message: String) {
    if (completed) return
    completed = true
    val data = Intent().apply {
      putExtra(RESULT_ERROR_CODE, code)
      putExtra(RESULT_ERROR_MESSAGE, message)
    }
    setResult(RESULT_ERROR, data)
    finish()
  }

  // endregion

  companion object {
    private const val TAG = "OtlivDepthScan"
    private const val CAMERA_PERMISSION_REQUEST = 0x0D5D
    private const val CAPTURE_TIMEOUT_MS = 4000L

    const val EXTRA_TITLE = "otliv.depthscan.title"
    const val EXTRA_HINT = "otliv.depthscan.hint"
    const val EXTRA_DONE = "otliv.depthscan.done"
    const val EXTRA_CANCEL = "otliv.depthscan.cancel"

    const val RESULT_ERROR = Activity.RESULT_FIRST_USER
    const val RESULT_MODEL_URI = "otliv.depthscan.modelUri"
    const val RESULT_PREVIEW_URI = "otliv.depthscan.previewUri"
    const val RESULT_SIZE_X = "otliv.depthscan.sizeX"
    const val RESULT_SIZE_Y = "otliv.depthscan.sizeY"
    const val RESULT_SIZE_Z = "otliv.depthscan.sizeZ"
    const val RESULT_ERROR_CODE = "otliv.depthscan.errorCode"
    const val RESULT_ERROR_MESSAGE = "otliv.depthscan.errorMessage"

    const val ERROR_DEPTH_UNSUPPORTED = "ERR_DEPTH_UNSUPPORTED"
  }
}
