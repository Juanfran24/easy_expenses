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
  // S-05.8b: ensureLegacyUserSpace.ts importa firebase-admin/auth (necesita
  // el uid de Firebase Auth real, no solo Firestore, para bootstrapear el
  // espacio de un usuario legado). `firebase-admin/auth` arrastra `jose`
  // (ESM puro, sin build CJS) — sin este permiso explícito, Jest lo trata
  // como node_modules opaco y falla con "Unexpected token 'export'".
  transformIgnorePatterns: ["/node_modules/(?!(jose)/)"],
};
