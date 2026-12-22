package expo.modules.bankalerts

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import android.telephony.SmsMessage

/**
 * Declared only by plugins/withBankAlertSms.js, never in this module's manifest.
 * Everything ends inside onReceive: Android allows the service to start because
 * the app is handling an SMS broadcast. Must never log.
 */
class BankSmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    SmsCapture(PrivateStore.settings(context)) { alert ->
      BankAlertTaskService.start(context, alert)
    }.onReceived { readParts(intent) }
  }

  // Null if any part is malformed: the array, or an element, is null, or reading it throws.
  private fun readParts(intent: Intent): List<SmsPart>? = try {
    val messages: Array<out SmsMessage?>? = Telephony.Sms.Intents.getMessagesFromIntent(intent)
    messages?.map { message ->
      SmsPart(
        sender = checkNotNull(message).originatingAddress,
        sentAt = message.timestampMillis,
        body = message.messageBody
      )
    }
  } catch (_: RuntimeException) {
    null
  }
}
