const { getDefaultConfig } = require("expo/metro-config");

module.exports = (() => {
  const config = getDefaultConfig(__dirname);

  const { transformer, resolver } = config;

  config.transformer = {
    ...transformer,
    babelTransformerPath: require.resolve("react-native-svg-transformer/expo"),
  };
  config.resolver = {
    ...resolver,
    assetExts: resolver.assetExts.filter((ext) => ext !== "svg"),
    sourceExts: [...resolver.sourceExts, "svg"],
    // Metro 0.82 (SDK 53) activa por defecto la resolución de
    // package.json#exports. El paquete `firebase` no publica una condición
    // "react-native" en su mapa de exports, así que Metro resuelve al
    // build ESM/web por defecto y `initializeAuth()` revienta con
    // "Component auth has not been registered yet" (confirmado en S-01.2,
    // ver docs/qa/COMPATIBILIDAD_UPGRADE_SDK52-57.md). Desactivarlo vuelve
    // a la resolución por `main`/`react-native` de siempre.
    unstable_enablePackageExports: false,
  };

  return config;
})();
