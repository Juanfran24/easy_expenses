// S-05.8a: CLI para activar o revertir el feature flag de cutover (plan
// §12.3 pasos 6/8) de un uid — envuelve setCutoverFlag (cutoverFlag.ts) con
// el mismo patrón de todos los CLI de scripts/migration (parseo de argv,
// nada reutilizable aquí). No se corre contra ningún proyecto real en esta
// sesión (S-05.8a construye y prueba el mecanismo, no lo activa) — hacerlo
// para un usuario interno real, contra staging/producción, es S-05.8b, con
// autorización explícita.
//
// Uso:
//   Activar v2 (emulador):    FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
//                              npm run migration:set-cutover-flag -- --uid=<uid> --version=2
//   Revertir a v1 (emulador): FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
//                              npm run migration:set-cutover-flag -- --uid=<uid> --version=1
//   Contra staging/prod:      GOOGLE_APPLICATION_CREDENTIALS=<ruta> MIGRATION_PROJECT_ID=<proyecto> \
//                              npm run migration:set-cutover-flag -- --uid=<uid> --version=<1|2>
import { DataSchemaVersion } from "../../src/models/CutoverFlag";
import { setCutoverFlag } from "./cutoverFlag";

const parseArg = (name: string): string | undefined =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

const run = async (): Promise<void> => {
  const uid = parseArg("uid");
  const versionArg = parseArg("version");

  if (!uid) {
    throw new Error("Falta --uid=<uid>.");
  }
  if (versionArg !== "1" && versionArg !== "2") {
    throw new Error('Falta o es inválido --version=<1|2> (debe ser exactamente "1" o "2").');
  }
  const schemaVersion = Number(versionArg) as DataSchemaVersion;

  const flag = await setCutoverFlag(uid, schemaVersion);

  console.log(
    `\ncutoverFlags/${uid} -> schemaVersion: ${flag.schemaVersion}` +
      (flag.activatedAt
        ? ` (activatedAt: ${flag.activatedAt.toISOString()})`
        : " (revertido a v1)")
  );
  console.log(
    schemaVersion === 2
      ? "Este usuario ahora resuelve v2 en la app (useDataVersion, S-05.8a) — la próxima vez que refresque su sesión."
      : "Este usuario vuelve a resolver v1."
  );
};

run().catch((error) => {
  console.error("No se pudo actualizar el cutoverFlag:", error);
  process.exitCode = 1;
});
