export default {
  expo: {
    owner: "easy_expenses",
    name: "Easy expenses",
    slug: "easy-expenses-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "myapp",
    userInterfaceStyle: "automatic",
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/icon.png",
      },
      package: "com.easyexpenses.app",
    },
    web: {
      bundler: "metro",
      // "static" era el modo de renderizado estático de expo-router (rutas
      // de archivo). Al retirar expo-router en S-01.5 (ver ADR-0001), ya no
      // aplica — "single" es el modo correcto para una SPA sin ese router.
      output: "single",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-asset",
      "@react-native-community/datetimepicker",
      "expo-font",
      "expo-status-bar",
      "expo-web-browser",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          backgroundColor: "#18181B",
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
