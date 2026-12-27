package expo.modules.bankalerts

/** One PDU of a message. [sentAt] is the time set by the network. */
internal class SmsPart(val sender: String?, val sentAt: Long, val body: String?)

/**
 * Turns a received SMS into an alert. There is no list of senders: the task only
 * keeps texts that look like a movement. [deliver] returns false if the task did
 * not start; that alert is lost, because the app cannot read past messages.
 */
internal class SmsCapture(
  private val settings: ChannelSettings,
  private val now: () -> Long = System::currentTimeMillis,
  private val deliver: (BankAlert) -> Boolean
) {
  /** [readParts] is only called if the channel is on; null means it could not be read. */
  fun onReceived(readParts: () -> List<SmsPart>?) {
    if (!settings.isEnabled(BankAlertChannel.SMS)) return
    val parts = readParts() ?: return
    // Android delivers the parts of a message together and in order.
    for ((sender, message) in parts.groupBy { it.sender.orEmpty() }) {
      // Without one part, the amount or the merchant could be read wrong.
      if (message.any { it.body == null }) continue
      val text = message.joinToString("") { it.body.orEmpty() }
      if (text.isBlank()) continue

      val keys = AlertKeys(settings.salt())
      deliver(
        BankAlert(
          channel = BankAlertChannel.SMS,
          text = text,
          // The phone's clock, as in notifications: the network's can be wrong.
          receivedAt = now(),
          receptionKey = keys.smsReception(sender, message.first().sentAt, text),
          sourceKey = keys.source(BankAlertChannel.SMS, sender)
        )
      )
    }
  }
}
