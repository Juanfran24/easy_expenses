// Configuración de pruebas de Easy Expenses (S-00.1).
//
// Se separan dos proyectos para que una prueba de dominio no arrastre el runtime
// de React Native y para que un fallo se atribuya al proyecto correcto:
//
//   domain     -> lógica pura (moneda, fechas, selectores, migraciones).
//                 Preset `jest-expo/node`, entorno node, sin renderizado.
//                 Convención: archivos `.test.ts`.
//   components -> componentes y pantallas con `react-test-renderer`.
//                 Preset `jest-expo` (React Native). No se usa `jest-expo/web`
//                 porque la app es nativa; si alguna vez se prueba la salida web,
//                 se añade un tercer proyecto en vez de cambiar este.
//                 Convención: archivos `.test.tsx`.
//
// La extensión decide el proyecto: una prueba de dominio no puede llevar JSX y
// una de componente sí, así que la regla no necesita mantenimiento manual.
//
// Los proyectos no declaran `rootDir`: Jest lo hereda de la ubicación de este
// archivo, y `<rootDir>` ya resuelve a la raíz del repositorio en ambos.

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: { name: "domain", color: "cyan" },
      preset: "jest-expo/node",
      testMatch: ["<rootDir>/src/**/*.test.ts", "<rootDir>/plugins/**/*.test.ts"],
    },
    {
      displayName: { name: "components", color: "magenta" },
      preset: "jest-expo",
      testMatch: ["<rootDir>/src/**/*.test.tsx"],
      // El preset de jest-expo no transforma react-native-gifted-charts ni su
      // dependencia gifted-charts-core: ambas publican ESM puro (`export {...}`)
      // sin build CJS, y el patrón por defecto las trata como node_modules
      // opacos. Esto arregla el parseo ("Unexpected token 'export'"), pero
      // NO basta para renderizar: `PieChart`/`BarChart` siguen fallando en
      // este entorno con "Element type is invalid" (probablemente interop
      // ESM/CJS del default export tras la transpilación, no investigado a
      // fondo — ver riesgo documentado en la sesión U-00.1). Por eso
      // DonutChartHome y StackedBarChart, y las pantallas que los usan
      // (Home, Reports), quedan fuera de la baseline visual de esta sesión.
      transformIgnorePatterns: [
        "/node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|react-native-gifted-charts|gifted-charts-core)",
        "/node_modules/react-native-reanimated/plugin/",
      ],
      // El entorno de prueba de react-native (react-native-env.js) declara las
      // condiciones de exports ['require', 'react-native']. El paquete
      // `firebase` (a diferencia de react-native mismo) no publica una rama
      // "react-native" en su mapa de exports, así que sin 'node' aquí cae al
      // branch "default", que es ESM puro y Jest no lo transforma. Con 'node'
      // añadido, resuelve la misma rama CJS que ya usa el proyecto "domain".
      testEnvironmentOptions: {
        customExportConditions: ["require", "react-native", "node"],
      },
      // Ver src/test/mocks/vectorIconsMock.tsx: expo-font no puede resolver
      // su módulo nativo en este entorno y cualquier ícono de
      // @expo/vector-icons revienta al renderizar. Se sustituye el paquete
      // completo (import nombrado y las subrutas con default export, p. ej.
      // "@expo/vector-icons/MaterialIcons") por un mock ligero.
      moduleNameMapper: {
        "^@expo/vector-icons$": "<rootDir>/src/test/mocks/vectorIconsMock.tsx",
        "^@expo/vector-icons/(.*)$": "<rootDir>/src/test/mocks/vectorIconsMock.tsx",
      },
      // S-04.2: fuerza a React Query a notificar de forma síncrona en todo
      // este proyecto (ver src/test/jestSetupReactQuery.ts). Sin esto, un
      // `setTimeout` real de query-core puede sobrevivir al cierre de un
      // archivo de prueba y bloquear el cierre limpio del worker de Jest.
      setupFilesAfterEnv: ["<rootDir>/src/test/jestSetupReactQuery.ts", "<rootDir>/src/test/jestSetupHiddenAmounts.ts"],
    },
  ],
};
