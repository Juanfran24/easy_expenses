// Configuración de pruebas del dry-run de migración (S-05.1).
//
// Mismo motivo que jest.rules.config.js: estas pruebas necesitan el
// Firebase Emulator Suite corriendo (`npm run test:migration` lo levanta
// con `firebase emulators:exec`) y usan el Admin SDK, que no está pensado
// para el bundle de la app — por eso viven fuera de `src/**`, donde los
// proyectos "domain"/"components" de jest.config.js no las alcanzan y
// `npm run test:ci` nunca necesita el emulador.
/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo/node",
  testEnvironment: "node",
  testMatch: ["<rootDir>/test/migration/**/*.test.ts"],
  testTimeout: 30000,
};
