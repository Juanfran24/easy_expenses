package expo.modules.bankalerts

import android.content.Context
import android.content.Intent
import android.os.Bundle
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/** Runs the JS task with the alert, starting React Native if it is not loaded. */
class BankAlertTaskService : HeadlessJsTaskService() {
  /**
   * The base class asks Android to redeliver the intent after a crash. That
   * would keep the alert text in the system for as long as the restart is
   * delayed, could repeat an alert after the dedupe window, and would crash
   * again if the alert itself caused it. One attempt is deliberate.
   */
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    super.onStartCommand(intent, flags, startId)
    return START_NOT_STICKY
  }

  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    return HeadlessJsTaskConfig(TASK_NAME, Arguments.fromBundle(extras), TIMEOUT_MS, true)
  }

  internal companion object {
    // Must match BANK_ALERT_TASK in index.ts.
    private const val TASK_NAME = "BankAlertTask"
    private const val TIMEOUT_MS = 30_000L

    /** Returns false if Android did not allow the service to start. */
    fun start(context: Context, alert: BankAlert): Boolean {
      val extras = Bundle().apply {
        putString("channel", alert.channel.value)
        putString("text", alert.text)
        putLong("receivedAt", alert.receivedAt)
        putString("receptionKey", alert.receptionKey)
        putString("sourceKey", alert.sourceKey)
      }
      return try {
        context.startService(Intent(context, BankAlertTaskService::class.java).putExtras(extras)) != null
      } catch (_: RuntimeException) {
        false
      }
    }
  }
}
