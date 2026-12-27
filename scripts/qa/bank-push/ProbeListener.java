package qa.easyexpenses.bankpush;

import android.app.Notification;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

public class ProbeListener extends NotificationListenerService {
    @Override public void onListenerDisconnected() {
        ProbeActivity.activeUntil = 0;
    }

    @Override public void onNotificationPosted(StatusBarNotification posted) {
        String source = PushFields.source(posted.getPackageName(), "ranchu".equals(Build.HARDWARE));
        if (source == null || SystemClock.elapsedRealtime() >= ProbeActivity.activeUntil) return;
        Notification notification = posted.getNotification();
        boolean summary = (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0;
        if (!PushFields.eligible(source, summary, true)) return;
        Bundle extras = notification.extras;
        if (extras == null) return;
        Log.i("EEBankPushQA", source + " " + PushFields.describe(
            extras.getCharSequence(Notification.EXTRA_TITLE),
            extras.getCharSequence(Notification.EXTRA_TEXT),
            extras.getCharSequence(Notification.EXTRA_BIG_TEXT)));
    }
}
