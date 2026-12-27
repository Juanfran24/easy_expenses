// Compartido por scripts/emulators.js y scripts/test-rules.js (S-03.1/S-03.2).
//
// firebase-tools >= 14 requiere JDK 21+; esta máquina de desarrollo solo
// tenía Java 8 a nivel de sistema. En vez de cambiar el JAVA_HOME global (que
// podría romper otras herramientas que dependen de Java 8), se instaló un
// JDK 21 portátil en `~/.jdks/jdk-21.0.12+8` (fuera del repo, no versionado).
// Esta función lo antepone al PATH solo para el proceso hijo que arranca el
// emulador; si no existe (otra máquina, u otra versión ya en el PATH), no
// toca nada y deja que el `java` del sistema decida.
const { existsSync } = require("node:fs");
const path = require("node:path");
const os = require("node:os");

function envWithPortableJdk() {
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
  return env;
}

module.exports = { envWithPortableJdk };
