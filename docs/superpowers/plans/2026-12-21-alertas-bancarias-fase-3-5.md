# Alertas bancarias, fases 3 a 5: captura automática · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** detectar con la app cerrada las notificaciones de Nu y Nequi (y los SMS bancarios en builds con interruptor), con activación y consentimiento explícitos.

**Architecture:** un módulo Expo local en Kotlin recibe el aviso, filtra por origen y entrega el texto en memoria a una tarea Headless JS. La tarea reutiliza extractor, borradores y aviso de las fases 0–2. Una pantalla de Configuración activa cada canal tras mostrar la divulgación.

**Tech Stack:** Expo SDK 57, RN 0.86, Kotlin, TypeScript, Jest, JUnit, Firebase Functions v2.

**Spec:** `docs/superpowers/specs/2026-12-19-deteccion-alertas-bancarias-design.md`. Evidencia previa: `docs/qa/2026-12-20-diagnostico-push-bancario-s23.md`, `docs/qa/2026-12-21-verificacion-headless-alertas.md`.

## Global Constraints

- Solo Android, espacio **Personal**, **COP**. Nunca cambiar el espacio activo.
- El texto del mensaje, el remitente, el paquete, la referencia bancaria y los dígitos de cuenta nunca salen del dispositivo, y tampoco van a Firestore, logs o analítica. En el teléfono no se guardan, con una única excepción: el borrador local cifrado puede contener el sufijo de la cuenta. Los borradores caducan a las 72 horas y se borran la próxima vez que se abre la app. Además se guardan, cifrados y 10 minutos como máximo, `receptionKey` y `sourceKey`, hashes con sal local.
- Orígenes push: exactamente `com.nu.production` y `com.nequi.MobileApp`. `com.android.shell` solo si el build lleva `EXPO_PUBLIC_BANK_ALERT_QA=true`.
- Canal desactivado: el código nativo descarta sin leer título ni cuerpo.
- Aviso individual: «Movimiento bancario detectado» / «Toca para revisar y completar el registro». `data` nunca lleva montos, comercios ni origen.
- Borrador: 72 h, 20 por UID, deduplicación de 10 minutos.
- SMS solo con `EXPO_PUBLIC_BANK_ALERTS_SMS=true` en compilación. Sin él, el APK no declara `RECEIVE_SMS` ni el receptor, y la UI no muestra el canal.
- La tarea en segundo plano nunca escribe en Firestore ni usa la red.
- Copy en español con tildes y signos de apertura; comentarios de código en inglés.
- No desplegar, no tocar producción, no instalar en el S23 sin un `SI` para la variante.
- Verificación de cada tarea: Jest de lo tocado, `npm run typecheck`, `npm run lint:ci`. Suite completa al final.

## Review Focus

1. **Aviso llegado con el proceso caído:** se detecta al reconectar el listener, una sola vez (Task 2).
2. **La persona guarda o descarta y después llega la misma operación por otro origen:** no reaparece (Task 1).
3. **Dos operaciones reales iguales del mismo banco en pocos minutos:** dan dos borradores (Tasks 1 y 2).
4. **Permiso retirado desde Ajustes:** la app lo muestra como inactivo y ofrece reactivarlo, sin aparentar que funciona (Task 5).
5. **Cierre de sesión o cambio de cuenta:** se detiene la captura, se borran borradores y se retiran los avisos (Tasks 3 y 4).

---

### Task 1: Deduplicación por origen

**Files:**
- Modify: `src/features/bank-alerts/drafts/draftStore.ts`, `src/features/bank-alerts/drafts/signature.ts`
- Test: `src/features/bank-alerts/drafts/draftStore.test.ts`

**Interfaces:**
- Produces: `saveDetectedDraft(input: { uid; spaceId; draft; receptionKey?: string; sourceKey?: string }, now?): Promise<DetectedDraft | null>`; `isSameMovement(a: BankAlertDraft, b: BankAlertDraft): boolean` en `signature.ts`, que sustituye a `crossChannelSignature`. `DetectedDraft` deja de exponer `signature`.

Reglas:
- Misma `receptionKey` en la ventana: se descarta (reentrega).
- `sourceKey` distinta en ambos y `isSameMovement`: se descarta (mismo movimiento por otro origen).
- Misma `sourceKey`, o alguna ausente: nunca se descarta por parecido.
- `isSameMovement`: monto definido e igual; hora presente en ambos con diferencia de 1 minuto como máximo, cruzando medianoche si hace falta; comercio igual solo cuando ambos lo traen. Comercio normalizado sin tildes, mayúsculas ni espacios repetidos. Si falta la hora en alguno: misma fecha y además comercio o sufijo presentes en ambos e iguales.
- Sufijo presente en ambos: con el mismo rol deben ser iguales y cuenta como dato compartido; con rol distinto, sufijos iguales impiden la unión y sufijos distintos se ignoran.
- Entre varios borradores compatibles se une con el de menor diferencia de minutos y, en empate, con el que comparta comercio o sufijo; cada borrador absorbe una sola alerta por origen.
- Al absorber una alerta se completan solo los campos ausentes del borrador o de la lápida (comercio, hora, sufijo), sin sustituir los presentes.
- Consumir un borrador dentro de la ventana lo deja como lápida (`settled: true`): no se lista, no se abre, no cuenta en el tope, sigue deduplicando y se elimina al pasar 10 minutos. `clearDetectedDrafts` sí lo borra.
- `receptionKey` y `sourceKey` se podan con el mismo mecanismo.

- [ ] **Step 1:** pruebas que fallan, una por regla, con estos casos: SMS `{4000, 2026-12-21, 10:15, "Éxito", 1234}` y push `{4000, 2026-12-21, 10:16}` de otro origen → 1 borrador; mismos datos y misma `sourceKey` con distinta `receptionKey` → 2; 23:59 y 00:00 del día siguiente → 1; diferencia de 2 minutos → 2; comercios distintos presentes en ambos → 2; consumir y recibir por otro origen a los 5 min → `null`, a los 11 min → nuevo borrador; una lápida no aparece en `listDetectedDrafts` ni en `getDetectedDraft`; el JSON persistido no conserva claves ni lápidas tras 10 minutos y otra operación.
- [ ] **Step 2:** ejecutar `npx jest src/features/bank-alerts/drafts`; deben fallar las nuevas.
- [ ] **Step 3:** implementar. Las entradas v1 ya guardadas con `signature` siguen siendo legibles.
- [ ] **Step 4:** todo en verde. **Step 5:** commit.

### Task 2: Módulo nativo y canal push

**Files:**
- Create: `modules/bank-alerts/` (`expo-module.config.json`, `index.ts`, `android/build.gradle`, `android/src/main/AndroidManifest.xml`, `android/src/main/java/expo/modules/bankalerts/*.kt`, `android/src/test/java/expo/modules/bankalerts/*Test.kt`)
- Modify: `.gitignore` (`android` → `/android`, más `modules/*/android/build/`)

**Interfaces:**
- Produces, desde `modules/bank-alerts/index.ts` (en plataformas sin módulo, no falla y devuelve valores inactivos):
  - `type BankAlertChannel = "push" | "sms"`
  - `isChannelAvailable(channel): boolean`
  - `hasNotificationAccess(): boolean`
  - `openNotificationAccessSettings(): Promise<void>`
  - `setChannelEnabled(channel, enabled: boolean): void` e `isChannelEnabled(channel): boolean`
  - Tarea Headless `"BankAlertTask"` con `BankAlertEvent = { channel: BankAlertChannel; text: string; receivedAt: number; receptionKey: string; sourceKey: string }`

Reglas nativas:
- `BankNotificationListener` descarta en este orden: canal desactivado, paquete fuera de la lista, `FLAG_GROUP_SUMMARY`, `FLAG_ONGOING_EVENT`, cuerpo vacío.
- Texto: título + `\n` + cuerpo. Cuerpo: último mensaje de `MessagingStyle`, si no `EXTRA_BIG_TEXT`, si no `EXTRA_TEXT`.
- `sourceKey = sha256(sal + "push" + paquete)`; `receptionKey = sha256(sal + sbn.key + instante + texto)`, donde el instante es `notification.when` si es mayor que 0 y, si no, `postTime`: dos avisos iguales con el mismo `sbn.key` no se confunden y releer el mismo da la misma clave. En ambas, cada parte va precedida de su longitud. La sal es aleatoria, se crea una vez y vive en `SharedPreferences` privadas.
- `onListenerConnected` procesa `activeNotifications` ordenadas por `postTime`, solo con `postTime` mayor que la marca guardada. La marca es el mayor `postTime` procesado y se pone en «ahora» al activar el canal, para no leer avisos anteriores.
- Logs: ninguno con contenido, paquete ni claves.
- Las decisiones (filtro, elección de texto, marca, claves) van en clases Kotlin sin dependencias de Android para probarlas con JUnit.

- [ ] **Step 1:** pruebas JUnit que fallan: orígenes permitidos y rechazados, `com.android.shell` solo en QA, canal desactivado sin leer el texto (el lector de texto es una función que la prueba verifica que no se llama), resumen y notificación en curso, prioridad del cuerpo, marca de tiempo, claves estables y distintas por origen.
- [ ] **Step 2:** implementar.
- [ ] **Step 3:** el controlador regenera `android/` y ejecuta las pruebas JUnit y la compilación; el implementador no arranca Gradle sin avisar en su informe.
- [ ] **Step 4:** commit, comprobando que `git ls-files modules` incluye los `.kt`.

### Task 3: Tarea en segundo plano, sesión y consentimiento locales

**Files:**
- Create: `src/features/bank-alerts/detection/settings.ts`, `src/features/bank-alerts/detection/task.ts` y sus pruebas
- Modify: `index.js` (registro solo en Android), `src/context/AuthContext/AuthProvider.tsx`

**Interfaces:**
- Consumes: Tasks 1 y 2.
- Produces, en `settings.ts` (expo-secure-store, clave `bankAlertDetection.v1`):
  - `type DetectionConsent = { version: "v1"; acceptedAt: number }`
  - `readDetection(): Promise<{ uid: string; spaceId: string; timezone: string; channels: Partial<Record<BankAlertChannel, DetectionConsent>> } | null>`
  - `enableChannel(scope: { uid; spaceId; timezone }, channel, now?): Promise<void>`, `disableChannel(channel): Promise<void>`
  - `clearDetection({ exceptUid }: { exceptUid: string | undefined }): Promise<void>`
- Produces, en `task.ts`: `handleBankAlert(event: BankAlertEvent): Promise<void>`.

Reglas:
- `handleBankAlert` termina sin efecto si no hay consentimiento `v1` para ese canal. Convierte `receivedAt` a fecha y hora civiles en `timezone`, llama a `readBankAlertDraft`, `saveDetectedDraft` y `notifyPendingDrafts` (Task 4). Nunca lanza ni registra contenido.
- `clearDetection` desactiva además los canales nativos. `AuthProvider` la llama junto a `clearDetectedDrafts`, con el mismo `exceptUid`.
- Si falla el almacén al activar, el canal nativo queda desactivado: nunca captura sin consentimiento guardado.

- [ ] **Step 1:** pruebas que fallan: sin consentimiento; canal no consentido; versión antigua; Nu y Nequi reales de `docs/qa/2026-12-20-diagnostico-push-bancario-s23.md` crean borrador con la fecha civil de `receivedAt` en `America/Bogota`; publicidad no crea nada; un error del almacén no lanza; cerrar sesión limpia y desactiva; restaurar la misma sesión conserva.
- [ ] **Step 2:** implementar. **Step 3:** verde y commit.

### Task 4: Un solo aviso para todos los pendientes

**Files:**
- Modify: `src/features/bank-alerts/notification.ts`, `BankAlertNotificationHost.tsx`, `drafts/draftEvents.ts`, `PendingAlertsEntry.tsx`, `src/layout/index.tsx` si la navegación lo exige; y sus pruebas

**Interfaces:**
- Produces: `notifyPendingDrafts(uid: string, spaceId: string, newest: DetectedDraft): Promise<void>` (sustituye a `notifyDetectedDraft`) y `syncPendingNotice(uid: string | undefined, spaceId: string | undefined): Promise<void>`.

Reglas:
- Un único `identifier: "bank-alerts"`: cada aviso reemplaza al anterior, así Android no los agrupa.
- Un pendiente: copy individual y `data: { bankAlertDraftId }`. Dos o más: título «Movimientos bancarios detectados», cuerpo «Toca para revisarlos en Por revisar», `data: { bankAlertTray: true }`.
- Tocar el aviso múltiple abre Movimientos con la bandeja abierta, vivo o en frío, solo en Personal.
- Canal Android propio: id `bank-alerts`, nombre «Alertas bancarias», `lockscreenVisibility` privada.
- Guardar o descartar llama a `syncPendingNotice`: sin pendientes retira el aviso; si queda alguno y el aviso seguía visible, lo actualiza sin sonido. Cerrar sesión lo retira.
- En un Hogar, el toque muestra «Esta alerta está en tu espacio Personal», sin cambiar de espacio.

- [ ] **Step 1:** pruebas que fallan, una por regla. **Step 2:** implementar. **Step 3:** verde y commit.

### Task 5: Activación y consentimiento

**Files:**
- Create: `src/screens/Configuration/BankAlertDetection.tsx` y prueba; `src/features/bank-alerts/detection/useDetectionChannel.ts`
- Modify: `src/screens/Configuration/index.tsx` (fila «Detección de movimientos» en PREFERENCIAS, solo Android), registro de rutas, `functions/privacyConsent.js` y su prueba, `src/features/privacy-consent/repository.ts`

**Interfaces:**
- `recordPrivacyConsent` acepta además `{ kind: "bankAlertsPush" | "bankAlertsSms", version: "v1", expectedUid }` y crea `users/{uid}/privacyConsents/{kind}-v1`. La llamada actual sin `kind` no cambia.
- `recordBankAlertConsent(channel: BankAlertChannel, expectedUid: string): Promise<void>` en el repositorio.

Reglas:
- Activar: divulgación → «Activar» → registro en servidor → `enableChannel` → permiso del sistema. Si falla el servidor, no se activa y muestra «No pudimos registrar tu autorización. Revisa tu conexión e inténtalo de nuevo.»
- Divulgación push, título «Detecta tus movimientos». Texto: «Easy Expenses leerá las notificaciones de Nu y Nequi para detectar compras y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.» Segundo párrafo: «Android te pedirá acceso a todas las notificaciones. Easy Expenses ignora las de otras apps.» Botones «Activar» y «Ahora no».
- Divulgación SMS: «Easy Expenses recibirá los SMS nuevos para detectar alertas de tu banco, incluso con la app cerrada. Android le entregará todos los SMS nuevos, también los personales; Easy Expenses descarta los que no son movimientos bancarios. No lee tus mensajes anteriores. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.»
- Estados por canal: «Activada», «Desactivada», «Falta el permiso de Android» (con acción para abrir Ajustes). Se recalcula al volver a primer plano.
- Si falta el permiso de notificaciones de la app, avisar: «Las alertas aparecerán en Por revisar, pero no recibirás avisos.»
- Desactivar un canal es inmediato. Si no queda ninguno, borra borradores y aviso, previa confirmación cuando hay pendientes.
- Fuera de Personal en COP: explica que solo funciona en Personal y no permite activar.

- [ ] **Step 1:** pruebas que fallan para cada estado y regla, y para la Function (`kind` desconocido, uid distinto, idempotencia, compatibilidad). **Step 2:** implementar. **Step 3:** verde y commit. No desplegar.

### Task 6: Canal SMS con interruptor de compilación

**Files:**
- Create: `modules/bank-alerts/android/src/main/java/expo/modules/bankalerts/BankSmsReceiver.kt`, `plugins/withBankAlertSms.js` y pruebas
- Modify: `app.config.ts`, módulo e `index.ts`, `src/features/bank-alerts/detection/useDetectionChannel.ts`

Reglas:
- El plugin añade `RECEIVE_SMS` y el receptor (`android:permission="android.permission.BROADCAST_SMS"`) solo con el interruptor. El manifiesto del módulo no los declara.
- `isChannelAvailable("sms")` refleja lo que declara el APK instalado.
- Une los SMS multiparte por remitente, en orden. Descarta sin leer el cuerpo si el canal está desactivado. Usa `goAsync` o termina en el mismo `onReceive`; arranca la tarea desde ahí y toma el wake lock antes de volver.
- `sourceKey = sha256(sal + "sms" + remitente)`; `receptionKey = sha256(sal + remitente + marca de tiempo del SMS + texto)`.
- Sin lista de remitentes: filtra el extractor, que exige formato de movimiento.
- Si Android no permite iniciar el servicio desde el receptor con la app cerrada, no falla: queda registrado en el informe y se decide en la Task 8.

- [ ] **Step 1:** pruebas: plugin con y sin interruptor, multiparte, canal desactivado. **Step 2:** implementar. **Step 3:** el controlador verifica el manifiesto final de ambos builds. **Step 4:** commit.

### Task 7: Variante `alertsqa` y documentación

**Files:**
- Modify: `app.config.ts`, `docs/ENTORNOS.md`, `docs/qa/2026-12-05-privacidad-y-tiendas.md`
- Create: `docs/qa/2026-12-21-declaraciones-play-alertas.md`

Reglas:
- `APP_VARIANT=alertsqa` cambia `android.package` a `com.easyexpenses.app.alertsqa` y el nombre a «Easy Expenses Alertas QA». Sin la variable, la configuración no cambia.
- La documentación describe datos leídos, tratamiento en el dispositivo, retención, consentimiento, Data Safety, la declaración de SMS lista pero no enviada y la comprobación pendiente del acceso a notificaciones en Play Console.

- [ ] **Step 1:** implementar. **Step 2:** comparar `npx expo config --json` con y sin variante. **Step 3:** commit.

### Task 8: QA en dispositivos (controlador)

- [ ] **Step 1:** AVD con build release y emuladores: activar, denegar, revocar, desactivar, app cerrada, reinicio real, uno y varios pendientes, Hogar, cierre de sesión, descarte con confirmación, publicidad y SMS de emulador (`adb emu sms send`), incluido el mismo movimiento por SMS y push.
- [ ] **Step 2:** con un `SI` del responsable, S23 con avisos reales de Nu y Nequi.
- [ ] **Step 3:** documentar en `docs/qa/` y commit. Suite completa, reglas y Functions.
