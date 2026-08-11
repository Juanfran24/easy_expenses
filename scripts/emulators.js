// S-03.1: arranca el Firebase Emulator Suite (Firestore + Auth).
//
// firebase-tools >= 14 requiere JDK 21+; esta máquina de desarrollo solo
// tenía Java 8 instalado a nivel de sistema. En vez de cambiar el JAVA_HOME
// global (que podría romper otras herramientas que dependen de Java 8), se
// instaló un JDK 21 portátil en `~/.jdks/jdk-21.0.12+8` (fuera del repo, no
// versionado) y este script lo antepone al PATH solo para este proceso hijo.
//
// Si el JDK portátil no existe (otra máquina, u otra versión), se cae al
// `java` del PATH del sistema tal cual — si ese Java ya es 21+, funciona
// igual; si no, firebase-tools lo dirá con su propio mensaje de error.
const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const portableJdkBin = path.join(
  os.homedir(),
  ".jdks",
  "jdk-21.0.12+8",
  "bin"
);

const env = { ...process.env };
if (existsSync(portableJdkBin)) {
  env.PATH = `${portableJdkBin}${path.delimiter}${env.PATH}`;
}

const result = spawnSync(
  "npx",
  ["firebase", "emulators:start", "--only", "auth,firestore"],
  { stdio: "inherit", env, shell: true }
);

process.exit(result.status ?? 1);
