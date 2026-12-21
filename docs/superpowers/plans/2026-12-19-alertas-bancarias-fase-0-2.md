# Alertas bancarias · Fases 0–2 (diagnóstico, verificación en segundo plano y base común) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saber qué texto entregan las apps bancarias en el S23, comprobar que una tarea JS puede procesar una alerta con la app cerrada y dejar en DEV el extractor, los borradores detectados, la bandeja **Por revisar** y **Revisar movimiento**. Los canales de captura se construyen después.

**Architecture:** el extractor TS del prototipo se porta tal cual con sus pruebas. Los borradores viven en `expo-secure-store`, ligados a UID y espacio, con caducidad y consumo único. Un aviso local de `expo-notifications` lleva solo el ID del borrador. La bandeja y el aviso abren el mismo formulario, que guarda con la escritura idempotente del prototipo.

**Tech Stack:** Expo SDK 57, RN 0.86, TypeScript, Jest (proyectos de componentes y de reglas), Firebase emulators, expo-notifications, expo-secure-store, Kotlin/Expo Modules (solo en la verificación desechable).

**Spec:** `docs/superpowers/specs/2026-12-19-deteccion-alertas-bancarias-design.md`. Prototipo de referencia: rama `opencode-alertas-snapshot`; leer con `git show opencode-alertas-snapshot:<ruta>`.

## Global Constraints

- Solo Android, espacio **Personal**, **COP**. Nunca cambiar el espacio activo.
- No guardar ni enviar el texto del mensaje, el remitente, el paquete, el canal ni la referencia o los dígitos de cuenta. Tampoco en Firestore, registros o analítica. El borrador solo contiene los campos de `BankAlertDraft` más los metadatos de la Task 3.
- Aviso: título exacto «Movimiento bancario detectado», cuerpo «Toca para revisar y completar el registro»; `data` solo `{ bankAlertDraftId }`.
- Borrador: caducidad de **72 h**; deduplicación de **10 min**; tope de 20 borradores vigentes por UID (se descartan los más antiguos).
- Tipos en la revisión: «Gasto · Ingreso · Entre mis cuentas», sin selección inicial.
- Instalar en el S23 exige un `SI` explícito del responsable para esa variante y preservar la app normal y su sesión. No usar el proyecto productivo; las pruebas remotas van contra `easy-expenses-staging`.
- Copy en español con tildes y signos de apertura; los comentarios de código en inglés.
- Verificación base de cada tarea con código: `npx tsc --noEmit`, `npx eslint . --quiet` y Jest de los archivos tocados. Al final, la suite completa.

## Review Focus

1. **Borrador de otra cuenta o espacio:** si se cierra sesión o se cambia a Hogar con un aviso pendiente, tocarlo no debe abrir el borrador ni mostrar datos (Task 3 y Task 5).
2. **Doble toque o aviso tocado tras guardar desde la bandeja:** no debe reabrir un formulario ni crear un segundo movimiento (Task 5).
3. **Reintento tras un error de red al confirmar:** debe reutilizar el mismo ID de escritura y crear un solo movimiento (Task 4).
4. **Fracción en COP** (`4.000,50`): monto vacío con explicación, nunca redondeado (Task 2).
5. **Almacenamiento corrupto o ilegible:** la lista de borradores debe tratarse como vacía sin romper Movimientos (Task 3).

---

### Task 1: Diagnóstico de notificaciones bancarias en el S23 (fase 0)

**Files:**
- Create: `scripts/qa/bank-push/*` (copiar del snapshot sin cambios)
- Create: `docs/qa/2026-12-XX-diagnostico-push-bancario-s23.md` (fecha real de ejecución)

**Interfaces:**
- Produces: la lista de paquetes verificados y, por paquete y tipo de movimiento, los campos presentes (`title`, `text`, `bigText`, `messagingStyle`) con indicación de si contienen monto en COP o texto oculto. Las fases 3 y 4 usan esa lista como orígenes habilitados.

- [ ] **Step 1:** `git checkout opencode-alertas-snapshot -- scripts/qa/bank-push`, y después ejecutar `pwsh scripts/qa/bank-push/build.ps1`. Esperado: pasan las pruebas Java, el APK `qa.easyexpenses.bankpush` queda firmado y el manifiesto no declara permisos.
- [ ] **Step 2:** pedir al responsable un `SI` para instalar `qa.easyexpenses.bankpush` en el S23. Sin `SI`, detenerse aquí.
- [ ] **Step 3:** con el `SI`, `adb install` y guiar al responsable: conceder el acceso a notificaciones, activar la sesión de 10 minutos y hacer una compra, una transferencia enviada y un dinero recibido en Bancolombia, Nequi y Nu (los que tenga). Recoger solo los indicadores con `adb logcat -s BankPushProbe`.
- [ ] **Step 4:** revocar el acceso, `adb uninstall qa.easyexpenses.bankpush` y comprobar que la app normal sigue instalada (`adb shell pm path com.easyexpenses.app`).
- [ ] **Step 5:** documentar los resultados por paquete y movimiento, sin cuerpos ni valores. Si una app entrega el texto completo, pedir al responsable que pegue en el chat **un ejemplo anonimizado** por tipo (con monto y comercio ficticios, conservando la estructura) como fixture para la Task 2. Commit del script y del documento.

### Task 2: Extractor en DEV con fixtures reales (fase 2)

**Files:**
- Create: `src/features/bank-alerts/parseBankAlert.ts`, `src/features/bank-alerts/parseBankAlert.test.ts` (del snapshot)

**Interfaces:**
- Produces: `readBankAlertDraft(text: string): BankAlertDraft | null` y el tipo `BankAlertDraft = { civilDate: string; civilTime?: string; merchant?: string; accountHint?: { suffix: string; role: "source" | "destination" }; amountMinor?: number; amountIssue?: "fractionalCOP" }`. `parseBankAlert` se conserva para las pruebas existentes.

- [ ] **Step 1:** traer ambos archivos del snapshot y ejecutar `npx jest src/features/bank-alerts/parseBankAlert.test.ts`. Esperado: PASS. Si falla por imports de `domain/money` que cambiaron en DEV, ajustar los imports y no la lógica.
- [ ] **Step 1b: fecha de recepción para avisos sin fecha.** Ampliar la firma a `readBankAlertDraft(text: string, receivedAt?: { civilDate: string; civilTime: string }): BankAlertDraft | null`. Si el texto no trae fecha y llega `receivedAt`, se usan su fecha y su hora; si el texto trae fecha, esa manda; sin fecha y sin `receivedAt`, devuelve `null` como hoy. El texto de un aviso push se entrega como `` `${title}\n${texto}` ``. En una transferencia, el nombre enmascarado del destinatario (`JUA*** EST******`) **no** se usa como `merchant`.
- [ ] **Step 2:** por cada ejemplo de la Task 1 (en `docs/qa/2026-12-20-diagnostico-push-bancario-s23.md`, sección «Fixtures»), añadir un `it("lee <banco> <tipo> …")` que afirme `amountMinor`, `civilDate`, `civilTime` y `merchant` esperados. Añadir también casos negativos que deben devolver `null`: un OTP («Tu código es 123456»), una publicidad con «$50.000 de descuento» y una solicitud de aprobación. Ejecutar y ver qué falla.
- [ ] **Step 3:** ampliar los patrones de `readBankAlertDraft` solo lo necesario para esos casos, sin romper los existentes.
- [ ] **Step 4:** el archivo completo debe pasar en verde. Commit.

### Task 3: Almacén de borradores detectados

**Files:**
- Create: `src/features/bank-alerts/drafts/draftStore.ts`, `src/features/bank-alerts/drafts/signature.ts`, `src/features/bank-alerts/drafts/draftStore.test.ts`
- Modify: `package.json` (`npx expo install expo-secure-store`), `jest.config.js` o el setup de mocks si hace falta un mock de `expo-secure-store`

**Interfaces:**
- Consumes: `BankAlertDraft` (Task 2).
- Produces:
  - `type DetectedDraft = { id: string; uid: string; spaceId: string; draft: BankAlertDraft; createdAt: number; expiresAt: number; signature: string | null }`.
  - `crossChannelSignature(draft: BankAlertDraft): string | null`, en `signature.ts`. Devuelve `null` si no hay `amountMinor`, o si falta `civilTime` y no hay `merchant` ni `accountHint`. Si no, un string estable de monto, fecha, hora al minuto, comercio normalizado (minúsculas, sin espacios dobles) y sufijo.
  - `saveDetectedDraft(input: { uid: string; spaceId: string; draft: BankAlertDraft; receptionKey?: string }, now = Date.now()): Promise<DetectedDraft | null>`. Devuelve `null` si en los últimos 10 min hay otro borrador del mismo UID con igual `receptionKey` o igual firma no nula. `receptionKey` se compara pero no se persiste más de 10 minutos.
  - `listDetectedDrafts(uid: string, spaceId: string, now = Date.now()): Promise<DetectedDraft[]>`: solo los vigentes, del más reciente al más antiguo.
  - `getDetectedDraft(id: string, uid: string, spaceId: string, now = Date.now()): Promise<DetectedDraft | null>`.
  - `consumeDetectedDraft(id: string): Promise<void>`.
  - `clearDetectedDrafts({ exceptUid }: { exceptUid: string | undefined }): Promise<void>` (conserva solo los de ese UID; revisión final).
  - Clave de almacenamiento: `bankAlertDrafts.v1`. El ID es opaco, de 20 caracteres alfanuméricos.

- [ ] **Step 1: pruebas** en `draftStore.test.ts` con `expo-secure-store` simulado en memoria:
  - `guarda y lista un borrador vigente del mismo uid y espacio`.
  - `no lista borradores de otro uid ni de otro espacio`.
  - `vence a las 72 horas`: `now + 72*3600e3 + 1` lo excluye.
  - `descarta la misma recepción dentro de 10 minutos y la acepta a los 10 min + 1 ms`.
  - `descarta la misma firma entre canales dentro de 10 minutos`.
  - `dos compras con igual monto y fecha pero distinta hora sí crean dos borradores`.
  - `getDetectedDraft devuelve null tras consumeDetectedDraft`.
  - `mantiene como máximo 20 borradores vigentes por uid`.
  - `un valor corrupto en el almacenamiento se trata como lista vacía` (Review Focus 5).
  - `clearDetectedDrafts({ exceptUid }) conserva solo los de ese uid`.
  - `el JSON persistido no contiene receptionKey de más de 10 minutos ni campos fuera de DetectedDraft`.
- [ ] **Step 2:** ejecutar; deben fallar porque el módulo no existe.
- [ ] **Step 3:** implementar `signature.ts` y `draftStore.ts`. Una sola lectura y escritura del JSON por operación; serializar las escrituras con una promesa en cadena del módulo para evitar carreras.
- [ ] **Step 4:** pruebas en verde, más `tsc` y `eslint`. Commit.

### Task 4: Revisar movimiento portado a la UI actual

**Files:**
- Create: `src/features/bank-alerts/BankAlertReview.tsx`, `src/features/bank-alerts/BankAlertReview.test.tsx`
- Modify: `src/data/firebase/repositories/transactionsRepository.ts` (añadir `saveImportedTransaction`, `newImportedExpenseId`, `ImportedTransactionInput` e `ImportedExpenseValidationError` del snapshot), `test/firestore-rules/importedTransactions.test.ts` (del snapshot)

**Interfaces:**
- Consumes: `BankAlertDraft` (Task 2).
- Produces: el componente `BankAlertReview({ draft, onClose, onSaved }: { draft: BankAlertDraft; onClose: () => void; onSaved: (transactionId: string) => void })`. Lee el usuario y el Personal activo del store. Si cambian mientras está abierto, llama a `onClose` sin guardar.
- Produces: `saveImportedTransaction(spaceId: string, uid: string, attemptId: string, input: ImportedTransactionInput, isCurrent: () => boolean): Promise<FinanceTransaction>`, con la misma semántica que en el snapshot.

- [ ] **Step 1:** traer `importedTransactions.test.ts` y ejecutar `npm run test:rules` con Java configurado. Debe fallar porque falta `saveImportedTransaction` en el repositorio de DEV.
- [ ] **Step 2:** portar las funciones del repositorio, comparando con `git diff c5df736 opencode-alertas-snapshot -- src/data/firebase/repositories/transactionsRepository.ts`, y adaptarlas a la versión actual del archivo. `npm run test:rules` en verde: un solo gasto con escrituras concurrentes y los saldos `16.000 / 2.000`, `23.000 / 2.000` y `20.000 / 5.000`.
- [ ] **Step 3: pruebas de componente** en `BankAlertReview.test.tsx`, con el repositorio simulado:
  - `prellena monto y fecha y deja el tipo sin seleccionar`.
  - `con fractionalCOP deja el monto vacío y muestra la explicación`.
  - `gasto exige cuenta y categoría antes de habilitar Guardar`.
  - `entre mis cuentas exige dos cuentas propias distintas`.
  - `un reintento tras un error reutiliza el mismo attemptId` (Review Focus 3).
  - `muestra Posible duplicado y permite Guardar de todos modos`.
  - `si cambia el espacio activo se cierra sin guardar`.
- [ ] **Step 4:** portar el componente del snapshot a los componentes actuales: `AmountField`, `SelectField`, `BottomSheet`, `KeyboardFormScroll`, `useDiscardConfirmation` y los tokens Midnight. Si una API de esos componentes cambió, adaptar el uso y no el componente compartido. Pruebas en verde, más `tsc` y `eslint`. Commit.

### Task 5: Bandeja «Por revisar», Importar alerta y aviso local

**Files:**
- Create: `src/features/bank-alerts/PendingAlertsEntry.tsx`, `src/features/bank-alerts/PendingAlertsSheet.tsx`, `src/features/bank-alerts/ImportAlertSheet.tsx`, `src/features/bank-alerts/notification.ts` y sus `*.test.tsx`/`*.test.ts`
- Modify: `src/screens/Transactions/TransactionsListV2/index.tsx` (montar la entrada solo en Personal), `src/layout/index.tsx` (manejar la respuesta del aviso, como hace el snapshot en `src/layout/index.tsx`), `src/context/AuthContext/AuthProvider.tsx` (`clearDetectedDrafts({ exceptUid })` al cerrar sesión o eliminar la cuenta)

**Interfaces:**
- Consumes: el almacén (Task 3) y `BankAlertReview` (Task 4).
- Produces:
  - `notifyDetectedDraft(draft: DetectedDraft): Promise<void>`, que publica el aviso con el copy global.
  - `openDraftFromNotification(response: NotificationResponse, uid: string | undefined, spaceId: string | undefined): Promise<DetectedDraft | null>`, que valida el borrador con `getDetectedDraft`.
  - `useDetectedDrafts(): { drafts: DetectedDraft[]; refresh(): void }`.
  - Las fases 3 y 4 solo llaman a `saveDetectedDraft` y `notifyDetectedDraft`.

- [ ] **Step 1: pruebas:**
  - `PendingAlertsEntry`: `muestra «Por revisar (2)» con dos borradores en Personal`, `no se muestra en Hogar ni con cero borradores`.
  - `PendingAlertsSheet`: `lista monto, fecha y comercio de cada borrador`, `al guardar desde la revisión consume el borrador y refresca el contador`, `Descartar consume sin escribir en Firestore`.
  - `notification`: `el aviso lleva solo bankAlertDraftId y el copy exacto`, `un aviso de otro uid o espacio no abre nada y muestra «Esta alerta ya no está disponible»` (Review Focus 1), `un aviso de un borrador consumido no reabre el formulario` (Review Focus 2).
  - `ImportAlertSheet`: `pegar una alerta reconocida abre la revisión`, `un texto no reconocido muestra «No reconocimos esta alerta»`.
  - `AuthProvider`: `cerrar sesión borra los borradores del uid`.
- [ ] **Step 2:** ejecutar; deben fallar.
- [ ] **Step 3:** implementar. La entrada en Movimientos queda como una fila «Por revisar (n)» encima de la lista, «Importar alerta» y «Simular alerta detectada», que guarda un borrador ficticio fijo (`Compraste $4.000,00 en TIENDA QA el 03/12/2026 a las 10:15`) y publica el aviso; ambas acciones solo existen detrás de `EXPO_PUBLIC_BANK_ALERT_QA=true`. Esta entrada sustituye a la QA del snapshot.
- [ ] **Step 4:** pruebas en verde, más `tsc`, `eslint` y la suite Jest completa con `--forceExit`. Commit.
- [ ] **Step 5:** QA en el AVD API 35 con una build de QA contra los emuladores locales:
  - Simular la alerta con el permiso de notificaciones denegado; luego concederlo.
  - Tocar el aviso con la app viva y en frío (terminar el proceso en segundo plano, sin forzar la detención).
  - Guardar desde la bandeja y luego tocar el aviso viejo.
  - Cerrar sesión con un borrador pendiente.
  - Registrar los resultados en `docs/qa/` y hacer commit.

### Task 6: Verificación desechable de Headless JS (fase 1)

**Files:**
- Create, en la rama desechable `spike/headless-alertas` (nunca se fusiona): `modules/bank-alerts-spike/` (módulo Expo local con `expo-module.config.json`, un `NotificationListenerService` y un `HeadlessJsTaskService`) y un registro de tarea en `index.js`
- Create, en `feat/alertas-bancarias`: `docs/qa/2026-12-XX-verificacion-headless-alertas.md`

**Interfaces:**
- Produces: la decisión **B** (Headless JS) o **C** (Kotlin) para las fases 3 y 4, con tiempos medidos.

- [ ] **Step 1:** el listener acepta solo `com.android.shell` en el AVD y lanza la tarea `BankAlertProbe`. La tarea llama a `readBankAlertDraft` y a `saveDetectedDraft`, y después a `notifyDetectedDraft`, importados de la rama (Tasks 2, 3 y 5). Registra en logcat solo `received`, `parsed`, `notified` y los milisegundos.
- [ ] **Step 2:** en el AVD API 35 con la app terminada en segundo plano, publicar con `adb shell cmd notification post -S bigtext -t "QA" qa "Compraste $4.000,00 en TIENDA QA el 03/12/2026 a las 10:15"`. Esperado: aparece «Movimiento bancario detectado» en menos de 10 s, y al tocarlo se abre la revisión. Repetir 5 veces y anotar los tiempos.
- [ ] **Step 3:** con un `SI` para la variante QA, repetir en el S23 (Android 17), incluido el caso de batería restringida. Para emitir el aviso de prueba en un dispositivo físico, la misma app ofrece «Publicar notificación de prueba» con un paquete simulado detrás de la marca de QA.
- [ ] **Step 4:** documentar la decisión B o C con evidencia. Si B falla en el S23 en más de 1 de 5 intentos, o tarda más de 10 s, la decisión es C. Borrar la rama desechable de forma local. Commit del documento en `feat/alertas-bancarias`.

---

**Siguiente plan (no incluido aquí):** fases 3 a 5 (canal push con la lista de orígenes de la Task 1, canal SMS con interruptor de compilación, activación y consentimiento, variante `alertsqa` con su registro en Firebase de staging, documentación y declaraciones de Play), según la decisión de la Task 6.

**Requisito de entrada, antes de conectar cualquier canal:** rediseñar la firma entre canales (`drafts/signature.ts` y la deduplicación de `drafts/draftStore.ts`; revisión final, Important 3). La firma actual falla en tres casos:

- Un SMS con comercio y sufijo y un push de la misma compra sin ellos dan firmas distintas y **duplican** el borrador. Hay que comparar por compatibilidad: monto y fecha iguales; comercio y sufijo solo cuando ambos los traen.
- Dos operaciones reales del **mismo canal** con igual firma dentro de 10 minutos se descartan como si fueran una. La regla debe limitarse a canales distintos, con un canal efímero que no se guarde en el borrador.
- La hora se compara al minuto exacto, y dos avisos con segundos de diferencia pueden cruzarlo. El borde de minuto necesita tolerancia (±1 min).

**Lecciones de la Task 6 para la fase 3** (evidencia en `docs/qa/2026-12-21-verificacion-headless-alertas.md`):

- Al reconectarse el listener (`onListenerConnected`), leer los avisos activos: Android puede tardar en revivir un proceso caído varias veces y los avisos de ese hueco se perderían.
- Con varios borradores pendientes, publicar un solo aviso que abra «Por revisar»: a partir de cierto número Android crea un resumen que solo abre la app.
- `.gitignore` ignora cualquier carpeta `android`, incluida la de `modules/bank-alerts`. Hay que acotar esa regla a `/android` antes de versionar el módulo.
- La tarea Headless necesita `uid` y espacio Personal sin depender de React: guardarlos cifrados al preparar la sesión y borrarlos al cerrarla.
