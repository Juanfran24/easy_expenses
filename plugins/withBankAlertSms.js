const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const PERMISSION = "android.permission.RECEIVE_SMS";
const RECEIVER = "expo.modules.bankalerts.BankSmsReceiver";

/**
 * Declares the SMS channel of modules/bank-alerts only when `enabled`. The
 * module's own manifest never does, so other builds do not request RECEIVE_SMS.
 *
 * It must also run when disabled: prebuild reuses an existing android/ folder,
 * and this removes what an earlier prebuild with the switch on left there.
 *
 * @type {import("expo/config-plugins").ConfigPlugin<{ enabled: boolean }>}
 */
const withBankAlertSms = (config, { enabled }) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults;
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    AndroidConfig.Permissions.removePermissions(manifest, [PERMISSION]);
    const receivers = (application.receiver ?? []).filter(({ $ }) => $["android:name"] !== RECEIVER);

    if (enabled) {
      AndroidConfig.Permissions.addPermission(manifest, PERMISSION);
      receivers.push({
        $: {
          "android:name": RECEIVER,
          // Exported so the system can reach it; only the system holds the permission.
          "android:exported": "true",
          "android:permission": "android.permission.BROADCAST_SMS",
        },
        "intent-filter": [{ action: [{ $: { "android:name": "android.provider.Telephony.SMS_RECEIVED" } }] }],
      });
    }

    if (receivers.length > 0) application.receiver = receivers;
    else delete application.receiver;
    return mod;
  });

module.exports = withBankAlertSms;
