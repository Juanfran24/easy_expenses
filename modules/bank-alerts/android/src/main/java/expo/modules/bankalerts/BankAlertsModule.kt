package expo.modules.bankalerts

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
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

    Function("installedPushSources") {
      BANK_PACKAGES.filter(::isInstalled)
    }

    Function("enabledPushSources") {
      PrivateStore.settings(context).pushSources().toList()
    }

    Function("setPushSources") { packages: List<String> ->
      PrivateStore.settings(context).setPushSources(packages.toSet())
    }

    Function("hasNotificationAccess") {
      hasNotificationAccess(context)
    }

    AsyncFunction<Unit>("openNotificationAccessSettings") {
      openNotificationAccessSettings()
    }
  }

  private fun isAvailable(channel: BankAlertChannel) = when (channel) {
    BankAlertChannel.PUSH -> true
    BankAlertChannel.SMS -> declaresSmsCapture()
  }

  // Package visibility hides the apps the manifest does not list in <queries>.
  private fun isInstalled(packageName: String) = try {
    context.packageManager.getPackageInfo(packageName, 0)
    true
  } catch (_: PackageManager.NameNotFoundException) {
    false
  }

  // Only builds made with EXPO_PUBLIC_BANK_ALERTS_SMS=true declare both; see
  // plugins/withBankAlertSms.js.
  private fun declaresSmsCapture(): Boolean {
    val declared = context.packageManager.getPackageInfo(
      context.packageName,
      PackageManager.GET_PERMISSIONS or PackageManager.GET_RECEIVERS
    )
    return declared.requestedPermissions.orEmpty().contains(Manifest.permission.RECEIVE_SMS) &&
      declared.receivers.orEmpty().any { it.name == BankSmsReceiver::class.java.name }
  }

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
