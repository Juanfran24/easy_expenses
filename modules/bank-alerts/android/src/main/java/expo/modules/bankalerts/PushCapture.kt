package expo.modules.bankalerts

/** Text fields of a notification, in the order they are preferred as body. */
internal class NotificationText(
  val title: String?,
  val lastMessage: String?,
  val bigText: String?,
  val text: String?
) {
  /** Title and body, or null when there is no body. */
  fun compose(): String? {
    val body = listOf(lastMessage, bigText, text).firstOrNull { !it.isNullOrBlank() } ?: return null
    return if (title.isNullOrBlank()) body else "$title\n$body"
  }
}

/** What the rules need from a notification. [readText] is only called once it is accepted. */
internal class PostedNotification(
  val key: String,
  val packageName: String,
  val postTime: Long,
  /** `Notification.when`, or 0 if the app did not set it. */
  val shownTime: Long,
  val isGroupSummary: Boolean,
  val isOngoing: Boolean,
  val readText: () -> NotificationText?
)

/** Decides which notifications become alerts. [deliver] returns false if the task did not start. */
internal class PushCapture(
  private val settings: ChannelSettings,
  private val acceptShell: Boolean,
  private val deliver: (BankAlert) -> Boolean
) {
  /**
   * A live notification is never compared with the watermark: the system
   * delivers it once, and it may arrive after a newer one.
   */
  fun onPosted(notification: PostedNotification) {
    process(notification)
  }

  /** Catches up with what was posted while the process was dead. */
  fun onConnected(activeNotifications: () -> List<PostedNotification>) {
    if (!settings.isEnabled(BankAlertChannel.PUSH)) return
    // Read once: two notifications can share the same post time.
    val watermark = settings.watermark(BankAlertChannel.PUSH)
    val missed = activeNotifications().filter { it.postTime > watermark }.sortedBy { it.postTime }
    for (notification in missed) {
      // Stop at the first failure so the watermark does not move past it.
      if (!process(notification)) return
    }
  }

  /**
   * Turns the channel off if the person withdrew the access. If it is granted
   * again outside the app, what arrived meanwhile is not read: the person has to
   * turn the channel on in the app, which moves the watermark. Android also
   * unbinds listeners that keep the access; those catch up in [onConnected].
   */
  fun onDisconnected(hasAccess: Boolean) {
    if (hasAccess) return
    try {
      settings.setEnabled(BankAlertChannel.PUSH, false)
    } catch (_: IllegalStateException) {
      // Off for this process; the app tries again when it is opened.
    }
  }

  /** Returns false only when an accepted alert could not be delivered. */
  private fun process(notification: PostedNotification): Boolean {
    if (!settings.isEnabled(BankAlertChannel.PUSH)) return true
    if (!mayRead(notification)) return true
    if (notification.isGroupSummary || notification.isOngoing) return true
    val text = notification.readText()?.compose() ?: return true

    val keys = AlertKeys(settings.salt())
    val instant = if (notification.shownTime > 0) notification.shownTime else notification.postTime
    val delivered = deliver(
      BankAlert(
        channel = BankAlertChannel.PUSH,
        text = text,
        receivedAt = notification.postTime,
        receptionKey = keys.pushReception(notification.key, instant, text),
        sourceKey = keys.source(BankAlertChannel.PUSH, notification.packageName)
      )
    )
    if (delivered) settings.advanceWatermark(BankAlertChannel.PUSH, notification.postTime)
    return delivered
  }

  /**
   * The bank has to be listed and chosen, and the notice newer than the choice.
   * Live ones are checked too: one posted just before the choice can still be
   * waiting for the main thread. The QA origin needs no choice.
   */
  private fun mayRead(notification: PostedNotification): Boolean {
    if (acceptShell && notification.packageName == SHELL_PACKAGE) return true
    if (notification.packageName !in BANK_PACKAGES) return false
    val since = settings.pushSourceSince(notification.packageName) ?: return false
    return notification.postTime > since
  }

  private companion object {
    const val SHELL_PACKAGE = "com.android.shell"
  }
}
