# Detección automática de alertas bancarias (SMS y notificaciones push) · Android

Fecha: 19 de diciembre de 2026. Rama: `feat/alertas-bancarias` (desde DEV `62c361f`). Road to Prod queda en pausa mientras se desarrolla esta función.

## Por qué

Es el diferenciador de Easy Expenses: los movimientos llegan solos y la persona solo confirma. El responsable del producto recibe alertas de compra por **SMS y por notificaciones de las apps bancarias**, y espera lo mismo de sus usuarios. La función debe operar con la app cerrada; un registro manual de cada movimiento no cumple el objetivo.

## Objetivos

1. Detectar en Android una alerta bancaria nueva por **notificación de una app bancaria** o por **SMS**, interpretarla en el dispositivo y, si se reconoce, avisar con una notificación propia.
2. Al tocar el aviso, abrir **Revisar movimiento** con monto, fecha y comercio (si es inequívoco) prellenados. La persona elige el tipo (Gasto · Ingreso · Entre mis cuentas), completa cuenta y categoría y confirma. Debe funcionar con la app viva y en arranque en frío.
3. **Importar alerta** (pegar texto) es **solo una herramienta de prueba** del extractor, visible únicamente en builds de QA (`EXPO_PUBLIC_BANK_ALERT_QA=true`); comparte el formulario. La detección para el usuario es automática (aclaración del responsable, 20 dic).
4. Dejar preparadas las declaraciones de Google Play y la evidencia para publicar, sin publicar.

## No objetivos

- iOS (no permite leer SMS ni notificaciones de otras apps).
- Correo electrónico, lectura del historial de SMS (`READ_SMS`) y notificaciones anteriores a la activación.
- Escritura en Hogar, conciliación con cuotas de Plan, reembolsos y categorización automática con IA.
- Guardado automático sin confirmación.

## Antiobjetivos (fracaso aunque funcione)

- Guardar o enviar fuera del dispositivo el texto del mensaje, el remitente, el paquete de origen, la referencia bancaria o los dígitos de cuenta. Tampoco se guardan en analítica ni en registros.
- Mostrar importes, comercios o cuentas en la pantalla bloqueada.
- Avisos falsos frecuentes (OTP, publicidad, rechazos o reversos tratados como movimientos), o movimientos duplicados por la misma recepción.
- Pedir permisos sin una explicación previa dentro de la app, o que un rechazo de Play obligue a retirar la app entera.

## Restricciones

- Expo SDK 57 / RN 0.86 con CNG: `android/` no se versiona. El código nativo va en un **módulo Expo local** (`modules/bank-alerts`, Kotlin) con su `AndroidManifest.xml` y, si hace falta, un config plugin.
- Solo espacio Personal y COP. No cambiar el espacio activo.
- Reutilizar la escritura v2 de movimientos, la advertencia de **Posible duplicado** y el reintento idempotente con el mismo ID.
- Instalación física en el S23: requiere un `SI` explícito para cada variante y debe preservar la app normal y su sesión.
- Política de Play:
  - `RECEIVE_SMS` necesita el formulario de permisos con la excepción [gestión de fondos por SMS](https://support.google.com/googleplay/android-developer/answer/10208820?hl=es), que Google aprueba caso por caso.
  - Para el acceso a notificaciones no se encontró un formulario equivalente; verificarlo en el Policy Center de Play Console antes de enviar.
  - Ambos canales requieren divulgación destacada y consentimiento afirmativo según la [política de datos de usuario](https://support.google.com/googleplay/android-developer/answer/10144311?hl=es).

## Enfoques considerados

| Enfoque | Resultado |
| --- | --- |
| A. Kotlin guarda el texto y JS lo interpreta al abrir | Descartado: guarda texto bancario en disco y avisa sin saber si la alerta es válida. |
| **B. Kotlin recibe y despierta una tarea Headless JS que ejecuta el extractor TS** | **Elegido**, sujeto a una verificación previa en dispositivo. Mantiene un solo extractor (TypeScript, ya probado) y conserva solo los campos permitidos. |
| C. Extractor portado a Kotlin; JS lo invoca también para el pegado | Respaldo si B no es fiable: Headless JS no arranca o no termina con el proceso detenido en Android 15–17, o con la nueva arquitectura. |

## Arquitectura (B)

1. **Captura nativa** (`modules/bank-alerts`):
   - `BankNotificationListener` (`NotificationListenerService`): acepta solo los paquetes de una **lista de orígenes verificados**. Ignora resúmenes de grupo, notificaciones en curso y actualizaciones del mismo `key` ya procesadas. Lee `EXTRA_TITLE`, `EXTRA_TEXT`, `EXTRA_BIG_TEXT` y el último mensaje de `MessagingStyle`.
   - `BankSmsReceiver` (`SMS_RECEIVED_ACTION`, permiso `RECEIVE_SMS`): reconstruye los SMS multiparte antes de procesar.
   - Si la detección está desactivada en la app (preferencia nativa), ambos descartan sin leer el cuerpo.
   - Entregan el texto solo en memoria a un `HeadlessJsTaskService`. Pasan también un identificador efímero de recepción, un hash con sal local del paquete o remitente, la hora y el texto, que solo sirve para deduplicar y nunca guarda el contenido.
2. **Tarea JS** (`bankAlertTask`):
   - Valida la sesión, el UID y el consentimiento vigente de la detección.
   - Ejecuta el extractor **flexible** (`readBankAlertDraft` del prototipo), conforme al [diseño de revisión ya aprobado](2026-12-06-revision-flexible-alertas-bancarias-design.md), porque compras, pagos, transferencias enviadas y dinero recibido generan aviso. Exige un monto y una fecha inequívocos, una sola operación y COP. Excluye rechazos, reversos, OTP, solicitudes de aprobación y publicidad. El tipo del formulario empieza sin seleccionar: la palabra de la alerta no decide entre gasto, ingreso o traspaso. Si no hay un movimiento reconocible, termina sin aviso.
   - Si lo es, guarda un **borrador** en almacenamiento local cifrado. El borrador contiene `id` opaco, `uid`, `spaceId` Personal, `amountMinor` o `amountIssue`, `civilDate`, `civilTime?`, `merchant?`, `accountHint?`, `createdAt`, `expiresAt` (72 h) y `dedupeKey`.
   - Publica con `expo-notifications` el aviso «Movimiento bancario detectado» / «Toca para revisar y completar el registro», con el `id` como único dato.
   - Nunca escribe en Firestore.
3. **Apertura**: el toque (vivo o en frío) valida el borrador: existe, no venció, pertenece al usuario y al Personal actuales y no se consumió. Si pasa la validación, abre **Revisar movimiento**. Guardar o descartar consume el borrador. Si no pasa, muestra un mensaje breve y no abre un formulario vacío.
4. **Bandeja**: un acceso **Por revisar (n)** en Movimientos lista los borradores vigentes, por si se descartó el aviso del sistema.
5. **Deduplicación**, calculada en JS después de interpretar:
   - **Mismo canal:** un hash con sal local del origen y el texto, durante 10 minutos, descarta las reentregas y actualizaciones de la misma notificación o SMS.
   - **Entre canales:** una firma de campos interpretados (monto, fecha, hora al minuto si existe, y comercio o sufijo de cuenta si existe) que llega por el otro canal dentro de 10 minutos no crea un segundo borrador.
   - **Error tolerado:** se acepta perder una segunda compra idéntica hecha en el mismo minuto por otro canal (caso raro; se registra a mano). Se prefiere esto a duplicar cada compra notificada por SMS y push.
   - Si falta la hora, la firma exige además el comercio o el sufijo, o no se deduplica entre canales.
   - **Límite conocido:** los 10 minutos se miden entre los momentos en que se procesa cada alerta, no entre los momentos en que se emitió. Si el servicio de notificaciones se reconecta y lee el push más de 10 minutos después del SMS, aparece un segundo borrador. Debe revisarse antes de publicar el canal SMS.
   - Al confirmar se mantiene la advertencia de posible duplicado contra los movimientos guardados.

## Activación y privacidad

- **Configuración → Detección de movimientos**: un interruptor por canal, «Notificaciones de apps bancarias» y «SMS del banco».
- Antes de cada permiso, una pantalla de divulgación explica qué se lee, que se procesa en el dispositivo, qué se descarta y que solo se guarda lo que la persona confirma. «Ahora no» deja la app funcionando sin detección.
- El acceso a notificaciones se concede en Ajustes de Android; `RECEIVE_SMS` se pide en tiempo de ejecución. El permiso de notificaciones de la app se pide aparte.
- El consentimiento (canal, versión del aviso y fecha) se guarda **localmente**, porque la tarea en segundo plano debe comprobarlo sin red. También se registra en el servidor, reutilizando el mecanismo y el callable de consentimiento de privacidad con un nuevo tipo, sin función nueva. Staging ya está en Blaze. Desactivar un canal, cerrar sesión o eliminar la cuenta borra los borradores y detiene la captura.
- Se actualizan la política de privacidad, Data Safety y la declaración de funciones financieras.

## Variante de pruebas

Las fases 1 a 5 en dispositivo usan una variante aislada `com.easyexpenses.app.alertsqa` («Easy Expenses Alertas QA»), conectada a **easy-expenses-staging** y nunca a producción. Se registrará como app Android en Firebase de staging; ese paso se pedirá en su momento. Convive con la app normal en el S23.

## Fases

0. **Diagnóstico push en S23** (APK `qa.easyexpenses.bankpush` existente, sin red): con autorización de instalación, compras y transferencias reales de Bancolombia, Nequi y Nu. Registrar solo indicadores (campos presentes, COP, ocultamiento). Resultado: la lista de orígenes y formatos habilitados. Revocar el acceso y desinstalar al terminar.
1. **Verificación Headless JS** (desechable): un módulo mínimo que, con el proceso detenido (sin forzar la detención), recibe una notificación sintética o un SMS de emulador, ejecuta una tarea JS y publica un aviso. Medir tiempos en AVD API 35 y en el S23. Si falla, cambiar a C antes de la fase 3.
2. **Base común en DEV**: portar `parseBankAlert` y sus pruebas, el borrador local, **Importar alerta** y **Revisar movimiento** a la UI actual de Movimientos. Ampliar el extractor con los formatos reales de la fase 0, usando ejemplos anonimizados como fixtures.
3. **Canal push** (listener, lista de orígenes, tarea, aviso, apertura en frío y en caliente, bandeja).
4. **Canal SMS** (receptor, multiparte, deduplicación entre canales).
5. **Activación, consentimiento, documentación y declaraciones de Play**; QA en AVD y S23 con los casos de la sección siguiente.

## Validación

- **Pruebas automáticas:**
  - Jest: extractor, borrador, deduplicación, apertura, consentimiento y bandeja.
  - Reglas e importación en el emulador de Firestore: un gasto por ID con reintento concurrente, saldos por tipo y ningún campo prohibido persistido.
  - Kotlin: lista de orígenes, multiparte y filtro de resúmenes.
- **Dispositivo:**
  - Permiso denegado, concedido y revocado; canal desactivado.
  - SMS no bancario, OTP y publicidad.
  - Alerta repetida (SMS y push de la misma compra) y alertas distintas.
  - Toque con la app viva y en arranque en frío.
  - Sesión o espacio incorrectos, borrador vencido y descarte sin escritura.
  - Gasto, ingreso y traspaso confirmados.
- **Antes de publicar:** verificar los permisos con la variante distribuida por Play; el instalador del emulador no lo acredita.

## Decidido por el responsable

- Ambos canales: SMS y notificaciones push de apps bancarias.
- Seguir la propuesta: diagnóstico primero; base común; push como canal principal; SMS como segundo canal con su trámite en Play.
- Delegó el cómo técnico.
- **Lanzamiento (19 de diciembre):** la primera publicación de v2 incluye la detección por notificaciones de apps bancarias. El canal SMS se construye detrás de un **interruptor de compilación**, por ejemplo `EXPO_PUBLIC_BANK_ALERTS_SMS` leído por el config plugin. Sin el interruptor no se declaran `RECEIVE_SMS` ni el receptor, y la UI oculta el canal. El canal entra en una actualización cuando Google apruebe la excepción. Un rechazo no bloquea la app. La fase 5 prepara la declaración de SMS, pero solo se envía con esa actualización.

- **Diseño aprobado el 19 de diciembre**, con una observación del responsable: valora especialmente la bandeja **Por revisar** de alertas detectadas sin confirmar. Es parte central de la experiencia, no un accesorio.

## Decisiones del implementador (revisables)

- Enfoque B con respaldo C.
- Extractor flexible: todos los tipos de movimiento avisan; el tipo lo elige la persona.
- Deduplicación entre canales por campos interpretados. Se tolera perder una segunda compra idéntica en el mismo minuto.
- Variante `alertsqa` contra staging.
- Consentimiento local más registro en el servidor con el callable existente.
- Borrador con caducidad de 72 h.
- Ventana de deduplicación de 10 minutos.
- Bandeja «Por revisar».
- Un interruptor por canal.

## A criterio del constructor

- Nombres internos, organización de archivos dentro del módulo y del feature.
- La librería de almacenamiento cifrado, si se respeta el contenido y la caducidad del borrador.
- Los detalles visuales, dentro del sistema Midnight Emerald.
