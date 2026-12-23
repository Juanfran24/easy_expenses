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

// Google Play has not approved RECEIVE_SMS, and production builds go there.
const bankAlertsSms = process.env.EXPO_PUBLIC_BANK_ALERTS_SMS === "true";
if (process.env.EAS_BUILD_PROFILE === "production" && bankAlertsSms) {
  throw new Error("EXPO_PUBLIC_BANK_ALERTS_SMS must not be on when EAS_BUILD_PROFILE is production; see docs/ENTORNOS.md");
}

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
      // Keeps the secure store out of Android backups.
      "expo-secure-store",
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
          backgroundColor: "#0E3B2E",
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
