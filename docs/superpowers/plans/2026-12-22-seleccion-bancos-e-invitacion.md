# Selección de bancos e invitación · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que la persona elija de qué apps bancarias lee avisos la detección y la descubra desde Movimientos.

**Architecture:** el módulo Kotlin guarda los bancos elegidos y filtra por lista cerrada y elección antes de leer el texto. TypeScript tiene el catálogo con nombres y estado, y la pantalla. El consentimiento de notificaciones pasa a `v2` en cliente y Function. El extractor admite más formas sin tocar sus exclusiones.

**Tech Stack:** Expo SDK 57, React Native 0.86, TypeScript, Kotlin (Expo Modules), Firebase Functions v2, Jest, JUnit.

**Spec:** `docs/superpowers/specs/2026-12-22-seleccion-bancos-e-invitacion-design.md`

## Global Constraints

- Paquetes y nombres exactos de la tabla de la spec. No se pide `QUERY_ALL_PACKAGES`.
- El texto, el remitente, el paquete y los bancos elegidos nunca salen del teléfono ni van a logs, Firestore o analítica.
- Ningún texto de notificación se lee antes de comprobar canal, lista y elección.
- La tarea en segundo plano no carga Firebase ni usa la red.
- Copy en español con tildes y solo afirmaciones ciertas. El código y los comentarios siguen el estilo del archivo.
- Notificaciones usa consentimiento `v2`; SMS, `v1`. La Function acepta `v1` y `v2` para `bankAlertsPush`, y solo `v1` para `bankAlertsSms` y el aviso de privacidad.
- Pruebas primero. `npm run typecheck` y `npm run lint:ci` limpios. Commits por ruta, Conventional Commits en español. Sin push ni despliegue. No tocar `.env*`, `.vscode/` ni `.superpowers/` salvo el informe propio.

## Review Focus

- Un banco activado después no entrega avisos publicados antes de activarlo, tampoco al reconectar el lector.
- Una aceptación `v1` guardada en el teléfono no mantiene la captura encendida con la app nueva.
- Un título de otro banco con palabras de rechazo o publicidad, y un cuerpo válido, sigue sin crear borrador.
- Apagar el último banco no deja el canal «Activada» sin leer nada.
- La invitación no parpadea al abrir Movimientos ni aparece en un Hogar, en iOS o tras «Ahora no».

### Task 1: Bancos elegidos en el módulo nativo

**Files:**
- Modify: `modules/bank-alerts/android/src/main/AndroidManifest.xml`, `ChannelSettings.kt`, `PushCapture.kt`, `BankAlertsModule.kt`, `BankNotificationListener.kt` si hace falta, `modules/bank-alerts/index.ts`
- Create: `modules/bank-alerts/android/src/main/java/expo/modules/bankalerts/BankCatalog.kt`
- Test: `ChannelSettingsTest.kt`, `PushCaptureTest.kt`

**Interfaces:**
- Produces, en `modules/bank-alerts/index.ts`: `installedPushSources(): string[]` (paquetes de la lista instalados), `enabledPushSources(): string[]`, `setPushSources(packages: string[]): void`. Sin módulo nativo devuelven `[]` y no hacen nada. `setPushSources` lanza si un paquete no está en la lista o no se pudo guardar.
- Kotlin: `internal val BANK_PACKAGES: Set<String>` en `BankCatalog.kt`; en `ChannelSettings`, `pushSources(): Set<String>`, `setPushSources(packages: Set<String>)`, `pushSourceSince(packageName: String): Long?`.

- [ ] Pruebas que fallan: sin elección no se lee ningún banco ni su texto; un banco de la lista no elegido se ignora sin llamar a `readText`; uno elegido se entrega; un paquete ajeno no se guarda; añadir un banco conserva la fecha de los que ya estaban y pone «ahora» al nuevo; quitar y volver a añadir renueva la fecha; al reconectar, un aviso de un banco con `postTime` anterior a su activación no se lee aunque supere la marca del canal, y uno posterior sí; escritura fallida lanza y no deja un banco nuevo capturando.
- [ ] Implementar. La elección y sus fechas se escriben en una sola operación de `LocalStore.write`. El origen de QA (`com.android.shell`) sigue aceptándose solo con `BANK_ALERT_QA`, sin necesidad de elección.
- [ ] Manifiesto: `<queries>` con los 10 paquetes. `installedPushSources` usa `getPackageInfo` y trata `NameNotFoundException` como no instalado.
- [ ] Ejecutar las pruebas JUnit del módulo. Commit.

### Task 2: Más formas en el extractor

**Files:** Modify `src/features/bank-alerts/parseBankAlert.ts`; Test `parseBankAlert.test.ts`

**Interfaces:** `readBankAlertDraft(text, receivedAt)` conserva su firma.

- [ ] Pruebas que fallan. Con `receivedAt` deben dar `amountMinor: 25_000`: «Compra por $25.000 en TIENDA QA», «Realizaste una compra por $25.000 en TIENDA QA», «Hiciste una compra de $25.000 en TIENDA QA», «Compra aprobada por $25.000 en TIENDA QA», «Retiraste $25.000», «Retiro por $25.000 en cajero», «Pago exitoso por $25.000», «Transferencia recibida por $25.000», «Transferencia enviada por $25.000», «Recibiste una transferencia de $25.000», «Pasaste $25.000 a ANA», «Consignación recibida por $25.000». Las compras con «en TIENDA QA» dan `merchant: "TIENDA QA"`; ninguna otra prellena comercio ni cuenta con el nombre de una persona.
- [ ] Título sin monto delante del cuerpo: «Notificación\nCompra por $25.000 en TIENDA QA» y «Movimiento en tu cuenta\nPagaste $25.000» dan borrador.
- [ ] Siguen en `null`: «Compra rechazada\nCompra por $25.000 en TIENDA QA», «Oferta\nCompra por $25.000 en TIENDA QA», «Compra por $25.000 y gana un bono», «Compra desde $25.000 en TIENDA QA», «Compra por $25.000 en TIENDA QA pendiente», «Retiro por $25.000 rechazado», «Transferencia programada por $25.000», «Pago por $25.000 vence mañana», «Paga $25.000 antes del 5 de enero», «Solicitud de pago por $25.000», «Tu código para compra por $25.000 es 123456», «Compra por USD 25», «Compra por $25.000. Saldo $100.000», «Movimiento en tu cuenta por $25.000», «Te prestamos $25.000», «Realizaste una compra por $25.000\nCompra por $30.000». Todas las pruebas actuales siguen pasando sin modificarse.
- [ ] Implementar y comprobar que las expresiones no tienen retroceso exponencial con textos de 4.000 caracteres. Commit.

### Task 3: Consentimiento `v2` de notificaciones

**Files:** Modify `functions/privacyConsent.js`, `src/features/privacy-consent/repository.ts`, `src/features/bank-alerts/detection/settings.ts`; Test `functions/privacyConsent.test.js`, `functions/privacyConsent.emulator.test.js`, `settings.test.ts` y los demás que fijen `v1` para `push`

**Interfaces:**
- Produces: `DETECTION_CONSENT_VERSION: Record<BankAlertChannel, "v1" | "v2">` exportado por `detection/settings.ts` con `{ push: "v2", sms: "v1" }`, usado también por `recordBankAlertConsent`.

- [ ] Pruebas que fallan: la Function crea `bankAlertsPush-v2`, sigue aceptando `bankAlertsPush` `v1`, rechaza `bankAlertsSms` `v2` y el aviso general `v2`; el cliente envía `v2` para `push` y `v1` para `sms`; un registro local `push` `v1`, activo o en espera de acceso, no cuenta como aceptado, y `sms` `v1` del mismo registro se conserva; al abrir la app con ese registro la captura nativa de `push` se apaga.
- [ ] Implementar. Commit.

### Task 4: Lista de bancos en la pantalla

**Files:** Create `src/features/bank-alerts/detection/banks.ts` y su prueba; Modify `src/screens/Configuration/BankAlertDetection.tsx`, `useDetectionChannel.ts`; Test `BankAlertDetection.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`installedPushSources`, `enabledPushSources`, `setPushSources`) y Task 3.
- Produces: `BANKS: { packageName: string; name: string; trial: boolean }[]`, en el orden de la spec.
- `activate(sources?: string[])` guarda la elección antes de encender o de esperar el acceso; con `push` sin bancos no activa. La ruta `BankAlertDetection` acepta `{ openDisclosure?: boolean }` y abre la divulgación de notificaciones una sola vez si se puede activar.

- [ ] Prueba que lee `BankCatalog.kt` y el manifiesto y falla si sus paquetes no coinciden con `BANKS`.
- [ ] Pruebas de pantalla que fallan: solo aparecen los instalados; en la divulgación, Nu y Nequi vienen marcados y los de prueba no; «Activar» deshabilitado sin ninguno marcado; sin ninguno instalado, texto y sin activar; con el canal activo, cada interruptor llama a `setPushSources` y un fallo muestra error y el estado real; apagar el último sigue el flujo de desactivar con su confirmación, y cancelar lo deja encendido; al volver a primer plano aparece un banco recién instalado, apagado; un segundo toque durante una operación no hace nada.
- [ ] Copy exacto:
  - Resumen: «Detecta los movimientos que avisan las apps bancarias que elijas.»
  - Divulgación, primer párrafo: «Easy Expenses leerá las notificaciones de las apps bancarias que elijas para detectar compras, pagos, retiros y transferencias, incluso con la app cerrada. El texto se procesa en tu teléfono y se descarta: no se guarda ni se envía. Los datos detectados, como el monto, la fecha, el comercio y los últimos dígitos de la cuenta, se guardan cifrados en tu teléfono para que los revises. Caducan a las 72 horas y se borran la próxima vez que abras la app. Solo se registra lo que tú confirmes.»
  - Segundo párrafo: «Android te pedirá acceso a todas las notificaciones. Easy Expenses ignora las de las apps que no elijas.»
  - Encabezado de la lista: «Elige tus bancos». Etiqueta: «En pruebas». Nota si hay alguno en pruebas: «Los bancos en pruebas pueden no detectar todos los movimientos.»
  - Sin ninguno: «No encontramos en tu teléfono ninguna de las apps bancarias compatibles.»
  - Texto de la pantalla: «Cuando la activas, Easy Expenses detecta movimientos en las notificaciones de tus apps bancarias y los deja en Por revisar. Tú decides cuáles registrar.» Con SMS: «… en las notificaciones de tus apps bancarias y en los SMS de tu banco, y los deja en Por revisar. Tú decides cuáles registrar.»
- [ ] El nombre accesible de cada interruptor incluye el banco y «En pruebas» cuando aplique. Commit.

### Task 5: Invitación en Movimientos

**Files:** Create `src/features/bank-alerts/DetectionInvite.tsx` y su prueba; Modify `src/screens/Transactions/TransactionsListV2/index.tsx`, `src/navigation/index.tsx` si no lo hizo Task 4

**Interfaces:** Consumes la ruta con `openDisclosure` y `BANKS`.

- [ ] Pruebas que fallan: aparece con todas las condiciones de la spec; no aparece en iOS, en un Hogar, en otra moneda, con un canal activo o esperando acceso, sin bancos instalados, mientras se lee el estado ni si falla la lectura; «Ahora no» la oculta y sigue oculta al volver a montar, solo para esa cuenta; «Activar» navega con `{ openDisclosure: true }`; al volver con la detección activada desaparece.
- [ ] Guardar el descarte con el mecanismo local que ya use el proyecto para preferencias por cuenta. Copy: título «Detecta tus movimientos automáticamente», texto «Easy Expenses puede leer los avisos de tus apps bancarias y dejarlos en Por revisar.», botones «Activar» y «Ahora no». Reutilizar los componentes de tarjeta y botón existentes. Commit.

### Task 6: Documentación y QA (controlador)

- [ ] Actualizar `docs/qa/2026-12-05-privacidad-y-tiendas.md`, `docs/qa/2026-12-21-declaraciones-play-alertas.md` y `docs/ENTORNOS.md` donde nombren solo Nu y Nequi o el consentimiento `v1`.
- [ ] AVD con build release: invitación, elegir bancos, apagar el último, paso de `v1` a `v2`, frases nuevas por aviso de prueba. Suites completas, reglas y Functions. Documentar en `docs/qa/`.
- [ ] Con autorización: desplegar `recordPrivacyConsent` en staging, instalar en el S23, probar con avisos reales.
