package expo.modules.bankalerts

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat

/** Bound by the system. All callbacks run on the main thread. Must never log. */
class BankNotificationListener : NotificationListenerService() {
  private val capture by lazy {
    PushCapture(PrivateStore.settings(this), acceptShell = BuildConfig.BANK_ALERT_QA) { alert ->
      BankAlertTaskService.start(this, alert)
    }
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    capture.onPosted(sbn.toPosted())
  }

  override fun onListenerConnected() {
    capture.onConnected {
      try {
        activeNotifications.orEmpty().map { it.toPosted() }
      } catch (_: RuntimeException) {
        // The access can be revoked in between; the next connection retries.
        emptyList()
      }
    }
  }

  /**
   * The system calls it when it unbinds the listener, as when the access is
   * withdrawn, but not when the process dies or the phone restarts.
   */
  override fun onListenerDisconnected() {
    capture.onDisconnected(hasAccess = hasNotificationAccess(this))
  }

  private fun StatusBarNotification.toPosted() = PostedNotification(
    key = key,
    packageName = packageName,
    postTime = postTime,
    shownTime = notification.`when`,
    isGroupSummary = notification.flags and Notification.FLAG_GROUP_SUMMARY != 0,
    isOngoing = notification.flags and Notification.FLAG_ONGOING_EVENT != 0,
    readText = { readText(notification) }
  )

  private fun readText(notification: Notification): NotificationText? = try {
    val extras = notification.extras
    NotificationText(
      title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString(),
      lastMessage = NotificationCompat.MessagingStyle
        .extractMessagingStyleFromNotification(notification)
        ?.messages?.lastOrNull()?.text?.toString(),
      bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString(),
      text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
    )
  } catch (_: RuntimeException) {
    // Extras come from another app and may not unparcel here.
    null
  }
}
