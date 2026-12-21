package expo.modules.bankalerts

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankAlertsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("BankAlerts")

    Function("isChannelAvailable") { channel: BankAlertChannel ->
      isAvailable(channel)
    }

    Function("isChannelEnabled") { channel: BankAlertChannel ->
      PrivateStore.settings(context).isEnabled(channel)
    }

    Function("setChannelEnabled") { channel: BankAlertChannel, enabled: Boolean ->
      if (enabled && !isAvailable(channel)) throw ChannelUnavailableException()
      PrivateStore.settings(context).setEnabled(channel, enabled)
    }

    Function("hasNotificationAccess") {
      context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context)
    }

    AsyncFunction<Unit>("openNotificationAccessSettings") {
      openNotificationAccessSettings()
    }
  }

  // This build only captures notifications.
  private fun isAvailable(channel: BankAlertChannel) = channel == BankAlertChannel.PUSH

  private fun openNotificationAccessSettings() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val listener = ComponentName(context, BankNotificationListener::class.java)
      val detail = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listener.flattenToString())
      try {
        return startSettings(detail)
      } catch (_: ActivityNotFoundException) {
        // Some devices only have the general list.
      } catch (_: SecurityException) {
        // Others do not let apps open the detail screen.
      }
    }
    startSettings(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
  }

  private fun startSettings(intent: Intent) {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}

private class ChannelUnavailableException :
  CodedException("This build does not support the requested bank alert channel")
