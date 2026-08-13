// S-05.1: mismo patrón que scripts/test-rules.js — levanta el Firestore
// Emulator Suite, corre la suite de pruebas del dry-run de migración contra
// él (Admin SDK, jest.migration.config.js) y lo apaga solo al terminar.
const { spawnSync } = require("node:child_process");
const { envWithPortableJdk } = require("./lib/jdk");

// Línea de comando completa (no array de args), por el mismo motivo que
// scripts/test-rules.js: con shell:true en Windows, un array se re-escapa
// para cmd.exe y se pierde el flag --config.
const command =
  'npx firebase emulators:exec --only firestore "npx jest --config jest.migration.config.js"';

const result = spawnSync(command, {
  stdio: "inherit",
  env: envWithPortableJdk(),
  shell: true,
});

process.exit(result.status ?? 1);
