// Isolated QA app that installs next to the normal one; see docs/ENTORNOS.md §7.
const isAlertsQa = process.env.APP_VARIANT === "alertsqa";

// A mistyped variant would build the normal app, and .env points to production.
// The messages name the variables, never their values.
if (process.env.APP_VARIANT && !isAlertsQa) {
  throw new Error('APP_VARIANT must be unset, empty or exactly "alertsqa"');
}
// Same check as src/config/config.ts: with the emulators no real project is used.
if (isAlertsQa && process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR !== "true") {
  const invalid = [
    process.env.EXPO_PUBLIC_PROJECT_ID !== "easy-expenses-staging" && "EXPO_PUBLIC_PROJECT_ID",
    process.env.EXPO_PUBLIC_AUTH_DOMAIN !== "easy-expenses-staging.firebaseapp.com" && "EXPO_PUBLIC_AUTH_DOMAIN",
    !process.env.EXPO_PUBLIC_API_KEY?.trim() && "EXPO_PUBLIC_API_KEY",
    // Otherwise a forgotten variable would silently come from .env.
    !["1", "true"].includes(process.env.EXPO_NO_DOTENV ?? "") && "EXPO_NO_DOTENV",
  ].filter(Boolean);
  if (invalid.length > 0) {
    throw new Error(`APP_VARIANT=alertsqa only builds against staging. Check ${invalid.join(", ")}; see docs/ENTORNOS.md §7`);
  }
}

const bankAlertsSms = process.env.EXPO_PUBLIC_BANK_ALERTS_SMS === "true";
const productionProject = "easy-expenses-api";
const usesEmulators = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === "true";

// Only the EAS builder sets EAS_BUILD_PROFILE. EAS CLI also evaluates this file on
// the computer, first without the project's variables, and must not stop there.
if (process.env.EAS_BUILD_PROFILE === "production") {
  const env = process.env;
  const project = productionProject;
  const senderId = env.EXPO_PUBLIC_MESSAGING_SENDER_ID?.trim();
  const privacyUrl = env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim().toLowerCase() ?? "";
  const invalid = [
    env.APP_VARIANT && "APP_VARIANT",
    !env.EXPO_PUBLIC_API_KEY?.trim() && "EXPO_PUBLIC_API_KEY",
    env.EXPO_PUBLIC_PROJECT_ID !== project && "EXPO_PUBLIC_PROJECT_ID",
    env.EXPO_PUBLIC_AUTH_DOMAIN !== `${project}.firebaseapp.com` && "EXPO_PUBLIC_AUTH_DOMAIN",
    !env.EXPO_PUBLIC_STORAGE_BUCKET?.startsWith(`${project}.`) && "EXPO_PUBLIC_STORAGE_BUCKET",
    !senderId && "EXPO_PUBLIC_MESSAGING_SENDER_ID",
    // The sender ID is the project number, and these two carry it.
    !env.EXPO_PUBLIC_APP_ID?.startsWith(`1:${senderId}:`) && "EXPO_PUBLIC_APP_ID",
    !env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB?.startsWith(`${senderId}-`) && "EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB",
    (!/^https:\/\/[^/]+\./.test(privacyUrl) || privacyUrl.includes("staging")) && "EXPO_PUBLIC_PRIVACY_POLICY_URL",
    env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === "true" && "EXPO_PUBLIC_USE_FIREBASE_EMULATOR",
    env.EXPO_PUBLIC_BANK_ALERT_QA === "true" && "EXPO_PUBLIC_BANK_ALERT_QA",
    // Google Play has not approved RECEIVE_SMS.
    bankAlertsSms && "EXPO_PUBLIC_BANK_ALERTS_SMS",
  ].filter(Boolean);
  if (invalid.length > 0) {
    throw new Error(`EAS_BUILD_PROFILE=production only builds the store app. Check ${invalid.join(", ")}; see docs/ENTORNOS.md §8`);
  }
}

// Any other EAS profile builds an app for testing, which must not reach real accounts.
if (process.env.EAS_BUILD_PROFILE && process.env.EAS_BUILD_PROFILE !== "production" && !usesEmulators) {
  const invalid = ["EXPO_PUBLIC_PROJECT_ID", "EXPO_PUBLIC_AUTH_DOMAIN"].filter((name) => {
    const value = process.env[name]?.trim();
    return !value || value === productionProject || value.startsWith(`${productionProject}.`);
  });
  if (invalid.length > 0) {
    throw new Error(`Only EAS_BUILD_PROFILE=production builds against the production project. Check ${invalid.join(", ")}; see docs/ENTORNOS.md §8`);
  }
}

// On the computer, .env decides the project and nothing else shows which one it is.
// It goes to stderr: some tools read the configuration from stdout.
if (!isAlertsQa && !process.env.EAS_BUILD_PROFILE) {
  const project = process.env.EXPO_PUBLIC_PROJECT_ID?.trim();
  const notice = usesEmulators ? "Platario usa los emuladores locales de Firebase."
    : !project ? "Platario no tiene proyecto de Firebase: falta EXPO_PUBLIC_PROJECT_ID."
      : project === productionProject
        ? `ATENCIÓN: Platario apunta a PRODUCCIÓN (${project}). Lo que hagas afecta a cuentas reales. Ver docs/ENTORNOS.md §3.`
        : `Platario apunta al proyecto de Firebase ${project}.`;
  // Expo evaluates this file many times in the same process.
  const shown = globalThis as { platarioProjectNotice?: string };
  if (shown.platarioProjectNotice !== notice) {
    shown.platarioProjectNotice = notice;
    console.warn(`\n${notice}\n`);
  }
}

// Libraries declare these, and nothing in the app uses them. The debug manifest
// declares SYSTEM_ALERT_WINDOW again, for the developer overlays.
const unusedPermissions = [
  "android.permission.SYSTEM_ALERT_WINDOW",
  // expo-file-system: exports use the app's cache and Android's own save dialog.
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  // expo-secure-store: only with requireAuthentication.
  "android.permission.USE_BIOMETRIC",
  "android.permission.USE_FINGERPRINT",
  // expo-application: only for getInstallReferrerAsync.
  "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
  // expo-notifications (ShortcutBadger): only for setBadgeCountAsync.
  "android.permission.READ_APP_BADGE",
  "com.anddoes.launcher.permission.UPDATE_COUNT",
  "com.htc.launcher.permission.READ_SETTINGS",
  "com.htc.launcher.permission.UPDATE_SHORTCUT",
  "com.huawei.android.launcher.permission.CHANGE_BADGE",
  "com.huawei.android.launcher.permission.READ_SETTINGS",
  "com.huawei.android.launcher.permission.WRITE_SETTINGS",
  "com.majeur.launcher.permission.UPDATE_BADGE",
  "com.oppo.launcher.permission.READ_SETTINGS",
  "com.oppo.launcher.permission.WRITE_SETTINGS",
  "com.sec.android.provider.badge.permission.READ",
  "com.sec.android.provider.badge.permission.WRITE",
  "com.sonyericsson.home.permission.BROADCAST_BADGE",
  "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
  "me.everything.badger.permission.BADGE_COUNT_READ",
  "me.everything.badger.permission.BADGE_COUNT_WRITE",
];

export default {
  expo: {
    owner: "easy_expenses",
    name: isAlertsQa ? "Platario Alertas QA" : "Platario",
    slug: "easy-expenses-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon-midnight.png",
    // Two installed apps with the same scheme would compete for its links.
    scheme: isAlertsQa ? "platarioalertsqa" : "platario",
    // Fijo en dark: la app solo tiene paleta dark (anexo §5.1, decisión de
    // U-04.1). "automatic" heredaría el light mode del sistema sin que
    // exista ningún token light — no publicar con "automatic" hasta que
    // exista un light mode completo con tokens semánticos propios.
    userInterfaceStyle: "dark",
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-midnight.png",
        backgroundImage: "./assets/images/adaptive-background.png",
        monochromeImage: "./assets/images/adaptive-monochrome.png",
        backgroundColor: "#123A2C",
      },
      package: isAlertsQa ? "app.platario.alertsqa" : "app.platario",
      // The data lives on the server; the session and drafts stay on the phone.
      allowBackup: false,
      blockedPermissions: unusedPermissions,
    },
    web: {
      bundler: "metro",
      // "static" era el modo de renderizado estático de expo-router (rutas
      // de archivo). Al retirar expo-router en S-01.5 (ver ADR-0001), ya no
      // aplica — "single" es el modo correcto para una SPA sin ese router.
      output: "single",
      favicon: "./assets/images/favicon-midnight.png",
    },
    plugins: [
      "expo-asset",
      "@react-native-community/datetimepicker",
      "expo-font",
      [
        "expo-notifications",
        { icon: "./assets/images/notification-mark.png" },
      ],
      "expo-status-bar",
      // Its backup rules would copy everything except the secure store.
      ["expo-secure-store", { configureAndroidBackup: false }],
      "./plugins/withoutDeviceTransfer",
      "./plugins/withDarkNavigationBar",
      // Always listed: without the switch it removes what an earlier prebuild added.
      ["./plugins/withBankAlertSms", { enabled: bankAlertsSms }],
      // Sin objeto de opciones a propósito: esa variante del plugin exige
      // `iosUrlScheme` (falla el build si falta) y hoy no hay build de iOS
      // ni cliente OAuth de iOS configurado (S-INS.1). Sin opciones, el
      // plugin solo copia google-services.json si `android.googleServicesFile`
      // está definido (no lo está: la app usa el SDK JS de Firebase, no
      // @react-native-firebase) — no-op seguro en Android hasta que eso
      // cambie. La verificación real en Android (paquete+SHA-1) ya la hace
      // Google Play Services en tiempo de ejecución, sin depender de este
      // plugin.
      "@react-native-google-signin/google-signin",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-mark.png",
          imageWidth: 144,
          backgroundColor: "#161616",
        },
      ],
    ],
    extra: {
      eas: {
        projectId: "a3893fe2-5a78-4524-84c7-59af0415c425",
      },
    },
  },
};
