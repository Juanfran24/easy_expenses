# ADR-0007: Admin SDK para lectura cross-user de migración; `migrationRuns` sin reglas propias

- **Estado**: aceptada
- **Fecha**: 2026-08-13
- **Sesión**: S-05.1

## Contexto

Plan §12.3 paso 3 exige un script en modo `dry-run` que reporte "usuarios,
documentos, huérfanos, montos no enteros, categorías sin resolver y
duplicados" sobre **todas** las colecciones legado (`transactions`,
`categories`, `payments`), no solo las de un usuario. Plan §10 fija
`migrationRuns/{runId}` como colección raíz del árbol v2, y ADR-0006
(S-04.0) dejó explícitamente pendiente definir su esquema y acceso "cuando
su sesión (S-05.1) lo implemente".

Estado real del código antes de esta sesión: el proyecto **no tiene ninguna
dependencia de Firebase Admin SDK ni service account** — toda lectura y
escritura pasa por el SDK cliente (`firebase/firestore`), que las Security
Rules limitan a los documentos del usuario autenticado (`ownsExisting()`,
`firestore.rules`). Un dry-run que necesita ver "usuarios" (plural) y
"documentos" (todos, de todos los dueños) para producir una fotografía
completa no puede hacerse con ese SDK sin iniciar sesión sucesivamente como
cada usuario conocido, lo cual no escala y no es lo que un run real
(S-05.8: "migrar el resto de usuarios internos") necesitará tampoco.

Se preguntó explícitamente al usuario cómo resolver este acceso (tres
opciones: Admin SDK + service account: SDK cliente por usuario autenticado;
solo emulador por ahora) y se eligió Admin SDK + service account.

## Decisión

- `scripts/migration/` usa **Firebase Admin SDK** (`firebase-admin`,
  devDependency nueva) para leer `transactions`/`payments`/`categories`
  completas, sin las restricciones de las Security Rules. Vive fuera de
  `src/` — Admin SDK depende de APIs de Node (fs, net, gRPC) incompatibles
  con Hermes/React Native, y nada bajo `src/` lo importa, así que Metro
  nunca lo alcanza (`npx expo export` no se ve afectado).
- Contra el **emulador**, no se necesita ninguna credencial real: el Admin
  SDK detecta `FIRESTORE_EMULATOR_HOST` y enruta ahí sin pedir un token de
  producción (docs/ENTORNOS.md §6). Contra **staging o producción**, se
  exige `GOOGLE_APPLICATION_CREDENTIALS` apuntando a un JSON de service
  account generado desde la consola de Firebase, nunca versionado
  (`.gitignore`: `*serviceAccountKey*.json`, `*service-account*.json`,
  `migration-reports/`). El script se niega a correr fuera del emulador si
  esa variable falta — así nunca reutiliza sin querer las credenciales de
  `.env` de la app (que hoy apuntan a producción).
- `MigrationRun` (`src/models/MigrationRun.ts`) fija el esquema del
  registro auditable de plan §12.1: `id`, `mode` (`"dry-run" | "apply"`),
  `targetProjectId`, `startedAt`/`finishedAt`, `writesPerformed`, `summary`
  (conteos del informe), `schemaVersion: 2`.
  `buildMigrationRunRecord` (`src/features/migration/migrationRun.ts`) es
  la única forma de construirlo y **rechaza** (lanza) un `mode: "dry-run"`
  con `writesPerformed !== 0` — el invariante "cero escrituras" del cierre
  de S-05.1 se hace cumplir en código, no solo se documenta.
- **`migrationRuns/{runId}` no recibe ningún bloque `match` nuevo en
  `firestore.rules`**: sigue cayendo en el `deny-by-default` de
  `{document=**}` ya existente desde S-03.1. Es la decisión correcta a
  largo plazo, no solo la más simple para hoy: el Admin SDK ignora las
  Security Rules por diseño (así es como accede sin restricción), y ningún
  cliente de la app debe poder leer ni escribir esta colección — no
  contiene datos financieros de usuario, pero sí expondría metadatos
  operativos (qué se migró, cuándo, cuántos huérfanos había) que no son
  asunto del cliente. No hace falta una regla explícita "siempre false"
  porque el catch-all de abajo ya lo cubre; se documenta con un comentario
  en `firestore.rules` para que no se lea como un olvido.
- Un run en modo `"dry-run"` **nunca** llama a una API de escritura de
  Firestore, ni siquiera para guardarse a sí mismo: el registro se imprime
  en consola y se guarda como JSON local en `migration-reports/`
  (`.gitignore`). Persistir `MigrationRun` en Firestore de verdad es
  trabajo del primer run en modo `"apply"` (S-05.2 en adelante), que sí
  escribirá vía este mismo Admin SDK.

## Consecuencias

- S-05.2/S-05.3 (migración real de categorías/transacciones) reutilizan
  `getAdminApp`/`fetchLegacyDataset` de `scripts/migration/` para sus
  propias escrituras cross-user, y `buildMigrationRunRecord` con
  `mode: "apply"` para auditar cada corrida real.
- Cualquiera que quiera correr el dry-run contra staging/producción
  necesita generar su propio service account desde la consola de Firebase
  — no hay uno compartido en el repo ni en CI. Documentado en
  docs/ENTORNOS.md §6, no resuelto aquí (fuera de alcance: automatizar su
  provisión, p. ej. vía Secret Manager, es un problema de CI/CD que no
  existe todavía en este proyecto).
- Introduce la primera dependencia "solo Node, nunca RN" del repo
  (`firebase-admin`, y `tsx` para ejecutar los scripts TypeScript sin paso
  de build). Si en el futuro se automatiza esto en CI, ese runner necesita
  Node — no Expo/Metro — para ejecutarlo.
- Queda fuera de esta ADR: el esquema final que tendrá `migrationRuns`
  cuando un run `"apply"` empiece a escribirlo de verdad (S-05.2). Esta ADR
  fija el tipo TypeScript y el invariante de cero escrituras en dry-run;
  cualquier cambio de forma en modo apply que no sea una extensión
  compatible amerita su propia ADR.

## Alternativas consideradas

- **SDK cliente, autenticado por usuario, uno a la vez.** Descartado para
  el dry-run de esta sesión: no puede producir un conteo real de
  "usuarios" sin conocerlos de antemano, y no escala a un run real sobre
  todos los usuarios internos (S-05.8). Sigue siendo válido y ya en uso
  para el resto de la app, que nunca necesita ver más que los datos de su
  propio usuario.
- **Reglas de Firestore para `migrationRuns` que permitan lectura a un rol
  "admin" del cliente.** Descartado: introduciría un concepto de
  superusuario en las Security Rules que no existe en ningún otro punto
  del plan, solo para una colección que ni siquiera necesita ser legible
  desde la app. El Admin SDK ya resuelve el acceso sin ese riesgo.
