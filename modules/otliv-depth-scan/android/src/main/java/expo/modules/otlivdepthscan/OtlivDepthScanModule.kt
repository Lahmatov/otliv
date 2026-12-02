package expo.modules.otlivdepthscan

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.util.Log
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Config
import com.google.ar.core.Session
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class DepthScanOptions : Record {
  @Field
  val title: String? = null

  @Field
  val hint: String? = null

  @Field
  val doneLabel: String? = null

  @Field
  val cancelLabel: String? = null
}

class OtlivDepthScanModule : Module() {
  private var pendingPromise: Promise? = null

  /** Cached result of the (relatively expensive) ARCore depth-mode check. */
  private var depthSupported: Boolean? = null

  private val context: Context?
    get() = appContext.reactContext

  override fun definition() = ModuleDefinition {
    Name("OtlivDepthScan")

    OnCreate {
      // The first checkAvailability() call may return UNKNOWN_CHECKING; warm it up early.
      context?.let { ctx ->
        try {
          ArCoreApk.getInstance().checkAvailability(ctx)
        } catch (e: Throwable) {
          Log.w(TAG, "ARCore availability check failed", e)
        }
      }
    }

    Function("isSupported") {
      return@Function isSupported()
    }

    AsyncFunction("scan") { options: DepthScanOptions, promise: Promise ->
      if (pendingPromise != null) {
        promise.reject(CodedException("ERR_SCAN_IN_PROGRESS", "A depth scan is already in progress", null))
        return@AsyncFunction
      }
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject(CodedException("ERR_NO_ACTIVITY", "No current activity to start the scanner from", null))
        return@AsyncFunction
      }
      val intent = Intent(activity, DepthScanActivity::class.java).apply {
        putExtra(DepthScanActivity.EXTRA_TITLE, options.title ?: "3D scan")
        putExtra(DepthScanActivity.EXTRA_HINT, options.hint ?: "Hold the phone 30–60 cm from the object and keep it in the centre.")
        putExtra(DepthScanActivity.EXTRA_DONE, options.doneLabel ?: "Done")
        putExtra(DepthScanActivity.EXTRA_CANCEL, options.cancelLabel ?: "Cancel")
      }
      pendingPromise = promise
      try {
        activity.startActivityForResult(intent, REQUEST_CODE)
      } catch (e: Throwable) {
        pendingPromise = null
        promise.reject(CodedException("ERR_SCAN_START", e.message ?: "Could not start the scanner", e))
      }
    }.runOnQueue(Queues.MAIN)

    // There is no built-in USDZ/PLY viewer on Android; the app shows `previewUri` instead.
    AsyncFunction("preview") { _: String ->
      return@AsyncFunction false
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) {
        return@OnActivityResult
      }
      val promise = pendingPromise ?: return@OnActivityResult
      pendingPromise = null
      val data = payload.data

      when (payload.resultCode) {
        Activity.RESULT_OK -> {
          val modelUri = data?.getStringExtra(DepthScanActivity.RESULT_MODEL_URI)
          if (data == null || modelUri == null) {
            promise.resolve(null)
            return@OnActivityResult
          }
          val sizeX = data.getDoubleExtra(DepthScanActivity.RESULT_SIZE_X, Double.NaN)
          val sizeY = data.getDoubleExtra(DepthScanActivity.RESULT_SIZE_Y, Double.NaN)
          val sizeZ = data.getDoubleExtra(DepthScanActivity.RESULT_SIZE_Z, Double.NaN)
          val size: Map<String, Double>? =
            if (sizeX.isNaN() || sizeY.isNaN() || sizeZ.isNaN()) {
              null
            } else {
              mapOf("x" to sizeX, "y" to sizeY, "z" to sizeZ)
            }
          promise.resolve(
            mapOf(
              "modelUri" to modelUri,
              "format" to "ply",
              "previewUri" to data.getStringExtra(DepthScanActivity.RESULT_PREVIEW_URI),
              "sizeCm" to size
            )
          )
          // A successful install means the device has a working ARCore now.
          depthSupported = true
        }
        DepthScanActivity.RESULT_ERROR -> {
          val code = data?.getStringExtra(DepthScanActivity.RESULT_ERROR_CODE) ?: "ERR_DEPTH_SCAN"
          val message = data?.getStringExtra(DepthScanActivity.RESULT_ERROR_MESSAGE) ?: "Depth scan failed"
          if (code == DepthScanActivity.ERROR_DEPTH_UNSUPPORTED) {
            depthSupported = false
          }
          promise.reject(CodedException(code, message, null))
        }
        else -> promise.resolve(null)
      }
    }
  }

  private fun isSupported(): Boolean {
    depthSupported?.let { return it }
    val ctx = context ?: return false
    val availability = try {
      ArCoreApk.getInstance().checkAvailability(ctx)
    } catch (e: Throwable) {
      Log.w(TAG, "ARCore availability check failed", e)
      return false
    }
    return when (availability) {
      ArCoreApk.Availability.SUPPORTED_INSTALLED -> {
        val supported = checkDepthMode(ctx)
        depthSupported = supported
        supported
      }
      // ARCore can be installed / updated from the scanner; depth support is re-checked there.
      ArCoreApk.Availability.SUPPORTED_NOT_INSTALLED,
      ArCoreApk.Availability.SUPPORTED_APK_TOO_OLD -> true
      // UNKNOWN_* (still checking / offline) and UNSUPPORTED_*: not now. Not cached, so a later
      // call can still return true.
      else -> false
    }
  }

  private fun checkDepthMode(ctx: Context): Boolean {
    var session: Session? = null
    return try {
      session = Session(ctx)
      session.isDepthModeSupported(Config.DepthMode.AUTOMATIC)
    } catch (e: Throwable) {
      Log.w(TAG, "Could not create an ARCore session to check depth support", e)
      false
    } finally {
      session?.close()
    }
  }

  companion object {
    private const val TAG = "OtlivDepthScan"
    private const val REQUEST_CODE = 0x0D5C
  }
}
