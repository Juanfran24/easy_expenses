// Configuración de pruebas de Firestore Security Rules (S-03.2).
//
// Deliberadamente SEPARADA de jest.config.js: estas pruebas necesitan el
// Firebase Emulator Suite corriendo (las levanta `firebase emulators:exec`
// en scripts/test-rules.js) y tardan segundos en vez de milisegundos por
// caso. Si vivieran dentro de jest.config.js, `npm run test:ci` fallaría en
// cualquier entorno sin emulador — por eso testMatch apunta a `test/`, fuera
// de `src/**`, donde los proyectos "domain"/"components" no las alcanzan.
/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo/node",
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/firestore-rules/**/*.test.ts"],
  // Las suites comparten proyecto de emulador y limpian sus datos entre casos.
  maxWorkers: 1,
  testTimeout: 30000,
};
