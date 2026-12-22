package expo.modules.bankalerts

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationManagerCompat

/** Whether the person lets this app read notifications now. */
internal fun hasNotificationAccess(context: Context): Boolean {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
    return context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context)
  }
  // Asks the service that binds the listener, which updates its answer before
  // unbinding it. The setting read above does not promise that order.
  return context.getSystemService(NotificationManager::class.java)
    .isNotificationListenerAccessGranted(ComponentName(context, BankNotificationListener::class.java))
}
