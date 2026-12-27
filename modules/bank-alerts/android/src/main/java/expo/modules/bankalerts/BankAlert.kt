package expo.modules.bankalerts

import expo.modules.kotlin.types.Enumerable

enum class BankAlertChannel(val value: String) : Enumerable {
  PUSH("push"),
  SMS("sms")
}

/** An accepted alert on its way to the headless task. Never log it or store it. */
internal class BankAlert(
  val channel: BankAlertChannel,
  val text: String,
  val receivedAt: Long,
  val receptionKey: String,
  val sourceKey: String
)
