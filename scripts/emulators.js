// S-03.1: arranca el Firebase Emulator Suite (Firestore + Auth) para
// desarrollo local manual. Ver scripts/lib/jdk.js para por qué antepone un
// JDK portátil al PATH.
const { spawnSync } = require("node:child_process");
const { envWithPortableJdk } = require("./lib/jdk");

const result = spawnSync(
  "npx",
  ["firebase", "emulators:start", "--only", "auth,firestore"],
  { stdio: "inherit", env: envWithPortableJdk(), shell: true }
);

process.exit(result.status ?? 1);
