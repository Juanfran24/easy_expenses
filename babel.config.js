// Configuración de Babel del proyecto (S-00.1).
//
// Hasta ahora no existía este archivo y Metro funcionaba con su default implícito:
// `@expo/metro-config` aplica `babel-preset-expo` cuando no encuentra config de Babel
// en la raíz (ver `loadBabelConfig`). Este archivo declara exactamente ese mismo
// preset, así que el bundle no cambia.
//
// Se hace explícito porque los presets `jest-expo/node`, `jest-expo/ios` y
// `jest-expo/android` sobrescriben el `configFile` que el preset raíz de jest-expo
// inyecta, y sin un config de Babel en el proyecto no transforman TypeScript:
// una prueba de dominio fallaba con "Cannot use import statement outside a module".

module.exports = function (api) {
  api.cache(true);

  return {
    presets: ["babel-preset-expo"],
  };
};
