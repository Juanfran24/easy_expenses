// S-03.2: reemplaza el placeholder de S-00.1 (ver historial del archivo).
//
// `firebase emulators:exec` levanta el Firestore Emulator con las reglas del
// repo, corre la suite de pruebas de reglas (jest.rules.config.js) contra
// él, y lo apaga solo al terminar — así CI y una corrida manual local usan
// exactamente el mismo camino, sin que nadie tenga que acordarse de levantar
// el emulador a mano primero.
const { spawnSync } = require("node:child_process");
const { envWithPortableJdk } = require("./lib/jdk");

// Se pasa como línea de comando ya armada (en vez de un array de args) a
// propósito: con shell:true en Windows, spawnSync re-escapa cada elemento
// del array para cmd.exe, y ese doble escapado se comía todo lo que venía
// después del primer espacio dentro de "jest --config ..." (firebase-tools
// terminaba corriendo "jest" a secas, sin el flag --config, contra el
// jest.config.js por defecto). Pasando la línea completa como un solo
// string, Node se la entrega a cmd.exe tal cual, sin reescapar nada.
const command =
  'npx firebase emulators:exec --only firestore "npx jest --config jest.rules.config.js"';

const result = spawnSync(command, {
  stdio: "inherit",
  env: envWithPortableJdk(),
  shell: true,
});

process.exit(result.status ?? 1);
