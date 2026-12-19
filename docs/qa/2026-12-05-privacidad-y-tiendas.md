# Datos, privacidad y declaraciones de tiendas

## Inventario del código de la candidata v2

| Dato | Dónde se procesa o guarda | Para qué se usa |
| --- | --- | --- |
| Correo, nombre visible, UID y proveedor de inicio de sesión | Firebase Auth. El nombre visible se copia en las membresías de Hogar. Firebase conserva el estado de verificación y gestiona la contraseña; la app y la web no guardan una copia de la contraseña. | Crear y recuperar la cuenta, autenticar, distinguir a los integrantes y responder solicitudes de privacidad. |
| Sesión de Firebase y verificación de Google | AsyncStorage en la app. La ruta web por contraseña conserva la sesión en memoria. En la ruta Google, el servidor verifica la credencial contra la identidad ya vinculada; la vista previa privada caduca y no se crea una cuenta ni una sesión Firebase. | Mantener acceso en la app y volver a verificar la identidad antes de solicitar la eliminación. |
| Ingresos, gastos, cuentas, saldos, presupuestos, metas, obligaciones y contribuciones | Firestore v2 y caché en memoria. La versión anterior tiene `transactions`, `categories` y `payments` por UID. | Calcular y mostrar el historial financiero que introduce la persona. En Hogar, las reglas permiten el acceso a sus integrantes según el rol. |
| Nombres y colores elegidos, categorías, beneficiarios y notas | Firestore. Los textos libres pueden contener datos personales que escribe la persona. | Organizar registros y distinguir transacciones. |
| Membresías, roles, invitaciones y auditoría | Firestore (`members`, `spaceRefs`, `spaceInvites`, `membershipAudit`). El servidor guarda el hash de las invitaciones. | Dar y revocar acceso a Hogar y mantener coherente su historial. |
| Fechas, títulos y otros datos de avisos locales | Expo Notifications y el sistema del dispositivo. La app solicita permiso cuando corresponde; el código revisado no solicita token de notificaciones remotas. | Mostrar recordatorios de vencimientos. Pueden aparecer en la pantalla bloqueada según la configuración del sistema. |
| Solicitudes de eliminación | Firestore conserva UID, pasos pendientes y hash del comprobante hasta la limpieza operativa. El endpoint público devuelve solo el estado. El cliente conserva el comprobante opaco para recuperar una respuesta perdida y la app conserva una tarea de limpieza hasta que termine. | Completar el borrado, reintentar y permitir seguimiento sin sesión. |
| Autorización de tratamiento | Firestore conserva la versión del aviso y la fecha del servidor bajo `users/{uid}/privacyConsents/{version}`. La app guarda el intento pendiente en el dispositivo para reanudarlo, junto con el nombre elegido si aún está completando el alta por correo. Al eliminar la cuenta, el backend retira el comprobante. | Acreditar la autorización y reintentar su registro sin crear otra cuenta. |
| Operación y migración | Cloud Logging de Functions; `migrationRuns` contiene conteos de operación. `scripts/migration/exportBackup.ts` puede producir copias JSON externas. | Diagnóstico, auditoría y restauración. Inventariar las copias existentes y confirmar acceso, eliminación y caducidad antes de publicar. |

Referencias del inventario: `src/database/index.ts`, `src/hooks/useGoogleAuth.tsx`, `src/models/`, `firestore.rules`, `functions/`, `src/features/notifications/`, `web/account-deletion/` y `app.config.ts`. El código revisado no integra SDK de publicidad, Firebase Analytics, Crashlytics ni tokens push. La página web carga el SDK de Firebase desde `www.gstatic.com`. Confirmar en la configuración de Firebase, SDK de Google y binarios firmados qué diagnósticos y datos de servicio recoge cada proveedor antes de cerrar las declaraciones.

## Borrador de política de privacidad

**Responsable del tratamiento de datos:** Juan Esteban Franco Estacio, operador de Easy Expenses desde Colombia.

**Easy Expenses** usa los datos de tu cuenta para darte acceso a tus registros financieros. Tú introduces los movimientos y puedes usar Easy Expenses en Personal o compartir un espacio Hogar con otras personas. Los integrantes de un Hogar pueden consultar los datos compartidos; sus roles determinan quién puede editarlos.

Firebase gestiona el inicio de sesión y almacena los registros. Si eliges iniciar sesión con Google, Google participa en la autenticación. Tu dispositivo programa los recordatorios cuando concedes permiso. Puedes gestionar ese permiso en los ajustes del sistema.

Desde **Configuración → Acceso y datos → Eliminar cuenta**, o desde la página web de eliminación, puedes consultar qué datos se borrarían y confirmar la solicitud con tu cuenta. Cuando termine el proceso, eliminaremos la cuenta, los espacios Personales propios y los registros de la versión anterior que correspondan a tu cuenta. Si quedan integrantes activos en un Hogar, conservaremos su historial financiero y retiraremos tus datos de identificación de los campos conocidos. Las notas que tú u otras personas escribieron pueden seguir conteniendo referencias personales; puedes pedir que revisemos una referencia concreta.

Si eres propietario de un Hogar con otros integrantes activos, la vista previa identifica a la persona que recibiría el espacio. Si eres la única persona activa, verás el cierre y borrado del Hogar como parte de la confirmación. Guarda el comprobante para consultar el estado después de que termine tu sesión.

### Tus derechos y cómo ejercerlos

Puedes acceder gratis a tus datos personales, conocer el uso que les damos, pedir que los actualicemos o corrijamos y solicitar prueba de tu autorización cuando corresponda. También puedes solicitar la supresión de tus datos o la revocación de tu autorización en los casos previstos por la ley.

Para presentar una consulta o un reclamo, escribe a [easyexpenses.soporte@gmail.com](mailto:easyexpenses.soporte@gmail.com). Indica el correo de tu cuenta, qué solicitas y cómo podemos responderte. Si perdiste el acceso a tu cuenta, indícalo en el mensaje. No envíes contraseñas ni códigos de verificación.

Según los artículos 14 a 16 de la [Ley 1581 de 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981), el plazo máximo de atención es de 10 días hábiles desde la recepción de una consulta y de 15 días hábiles desde el día siguiente a la recepción de un reclamo. Si necesitamos más tiempo, te indicaremos el motivo y la fecha de respuesta. La ampliación no puede superar 5 días hábiles para consultas ni 8 para reclamos. Después de agotar el trámite de consulta o reclamo, puedes presentar una queja ante la Superintendencia de Industria y Comercio (SIC).

**Pendiente antes de publicar:** confirmar el domicilio, la dirección y el teléfono de contacto; definir cómo acreditar la identidad si se perdieron los métodos de acceso y cómo tramitar los reclamos; revisar el aviso y el registro de la autorización al crear una cuenta; confirmar la ubicación de Firebase y las condiciones del tratamiento internacional; trasladar a la política pública la retención acordada (copias 30 días, comprobante 90 días, registro de borrado 37 días); fijar la fecha de vigencia y publicar los enlaces.

## Borrador de términos

Easy Expenses te permite registrar, organizar y consultar datos financieros. Los resultados dependen de los datos que ingreses. La app no presta asesoría financiera ni conecta tus cuentas bancarias.

Usa tu propia cuenta y comparte invitaciones de Hogar solo con las personas que deban tener acceso. El propietario gestiona quién pertenece a cada Hogar. Salir o eliminar tu cuenta puede dejar el historial de un Hogar activo disponible para sus integrantes, en los términos descritos en la política de privacidad.

Puedes pedir la eliminación de tu cuenta desde la app o el sitio web. Antes de confirmarla, Easy Expenses te indica los espacios y los datos que se verán afectados.

**Pendiente antes de publicar:** responsable, contacto, fecha de vigencia y revisión de los términos para los países en los que se distribuirá la app.

## Preparación de formularios

Las siguientes son categorías candidatas. Revisar la versión firmada y la configuración de los proveedores antes de enviar las respuestas.

| Inventario | Google Play Data Safety | Apple App Privacy |
| --- | --- | --- |
| Nombre y correo de autenticación | Información personal: nombre y dirección de correo. Recogidos para gestión de cuenta y funcionalidad. | Información de contacto: nombre y correo. Vinculados a la persona, para funcionalidad de la app. |
| UID | Información personal: IDs de usuario. | Identificadores: ID de usuario. Vinculado a la persona, para funcionalidad. |
| Importes, registros, presupuestos, metas y obligaciones | Información financiera: revisar «Historial de compras» para transacciones y «Otra información financiera» para saldos, presupuestos y obligaciones; distinguirlos de números de tarjeta o cuentas bancarias reales. | Información financiera: otra información financiera. Vinculada a la persona, para funcionalidad. |
| Notas y nombres libres sincronizados | Otro contenido generado por usuarios. | Contenido del usuario: otro contenido del usuario. Vinculado a la persona, para funcionalidad. |
| Invitaciones y datos que comparten integrantes de Hogar | Revisar la excepción de transferencia iniciada por el usuario y la relación con Firebase como proveedor; no marcar «sin compartir» basándose solo en que no hay publicidad. | Revisar el acceso voluntario de otros miembros y las prácticas de cada proveedor. |
| Notificaciones locales | Confirmar que permiso y contenido local no implican recogida adicional de tokens. Los datos fuente sincronizados ya figuran arriba. | Confirmar que no hay recogida adicional por notificaciones locales. |
| Diagnósticos, logs y SDK de terceros | Verificar recogida real, cifrado en tránsito, propósitos y transferencia de datos según el entorno. | Verificar diagnósticos, datos de uso y prácticas de terceros. Marcar seguimiento solo si las prácticas encajan en la definición de Apple. |

Referencias de tienda: [Google Play: eliminación](https://support.google.com/googleplay/android-developer/answer/13327111?hl=es), [Google Play: Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=es), [Apple: eliminación](https://developer.apple.com/support/offering-account-deletion-in-your-app/), [Apple: detalles de privacidad](https://developer.apple.com/app-store/app-privacy-details/).

La [declaración de funciones financieras de Play](https://support.google.com/googleplay/android-developer/answer/13849271?hl=es) se completa también para pruebas cerradas. Describir el registro manual y la planificación: «transferencia» mueve el importe entre cuentas dentro del registro de Easy Expenses; no ordena una transferencia real. Confirmar la categoría aplicable del formulario con la versión firmada; no declarar servicios bancarios, carteras ni asesoría basándose en nombres de pantallas.

## Publicación y operación

1. **Retención acordada el 19 de diciembre de 2026:** copias de Firestore durante **30 días**. El comprobante completado se puede consultar **90 días**. El trabajo completado `accountDeletions/{uid}` se conserva **37 días** (30 + 7 de margen) y sirve como registro de restauración. Para restaurar, primero se exportan los UID de `accountDeletions` en estado `completed` de la base viva. Después se restaura en una base nueva y se vuelve a ejecutar la eliminación de cada UID con fecha posterior a la copia. Solo entonces se reabre el acceso. Las tres caducidades usan `expiresAt` con políticas TTL de Firestore; el servidor trata como inexistente un comprobante vencido aunque el TTL aún no lo haya retirado. Comprobar el buzón de soporte: puede recibir solicitudes y orientar la recuperación, pero sin un procedimiento aprobado de verificación no debe autorizar el borrado en nombre de otra persona. Las referencias en textos libres se revisan por caso.
2. Confirmar un origen HTTPS público. Servir `web/account-deletion/` con `config.json` que contenga configuración web pública de Firebase, `privacyPolicyUrl`, `supportEmail` (`easyexpenses.soporte@gmail.com`) y `googleClientId`; excluir `config.example.json` y `privacidad.html` del sitio de producción. Añadir el origen a los dominios autorizados de Firebase Auth y a los orígenes JavaScript del cliente web de Google. Configurar `DELETION_GOOGLE_CLIENT_ID` con esa misma audiencia y `DELETION_GOOGLE_NONCE_SECRET` como secreto de servidor (al menos 32 bytes); no copiar el secreto al sitio ni a Git. Verificar OAuth primero en un entorno autorizado de prueba. Usar `EXPO_PUBLIC_PRIVACY_POLICY_URL` para el enlace de la app.
3. Aplicar primero las reglas Firestore que congelan escrituras; después habilitar Functions y, por último, publicar la app y la página. El saneamiento de Hogares guarda `lastScrubbedHouseholdId` después de terminar cada Hogar y conserva el alias por Hogar ante reintentos. El inventario inicial y la comprobación de alcance siguen leyendo las membresías; medir cargas reales antes de afirmar capacidad de producción.
4. Configurar TTL sobre `expiresAt` en `accountDeletions` (37 días; incluye el bloqueo de 24 horas para tokens antiguos) y `accountDeletionReceipts` (90 días tras completarse). Tras resolver una inconsistencia conservando el alcance aprobado, una persona autorizada puede crear un documento en `accountDeletionRetries` con el `uid` del trabajo. El procesamiento vuelve a validar las raíces y membresías; si el efecto aprobado cambió, conservar el bloqueo y pedir revisión y reconfirmación al titular antes de proceder. No vaciar el bloqueo para forzar una nueva solicitud.
5. Probar el flujo web sin instalación y el recorrido físico en Android e iOS con cuentas sintéticas. Si iOS ofrece Google para la cuenta principal, verificar la alternativa de inicio de sesión que permite mantener el correo privado según la [regla 4.8 de Apple](https://developer.apple.com/app-store/review/guidelines/#login-services). Confirmar contacto, enlaces, binarios firmados y declaraciones antes de enviar a Google Play y App Store.
6. Configurar el TTL de `accountDeletionGooglePreviews.expiresAt`: las vistas vencen a los 15 minutos y los desafíos firmados a los 5 minutos. Firestore puede retirar físicamente los registros después de la caducidad; el servidor rechaza su uso desde el vencimiento. Emitir un desafío anónimo no escribe en Firestore. Límites implementados: `manageAccountDeletion` y `manageGoogleAccountDeletion` tienen `maxInstances` mediante `DELETION_MAX_INSTANCES` (3 por defecto) y concurrencia 20. El endpoint de Google, exclusivo de la web, puede exigir App Check con `DELETION_ENFORCE_APP_CHECK`; la página activa reCAPTCHA v3 si `config.json` incluye `appCheckSiteKey`. No se exige en `manageAccountDeletion` porque también lo llama la app Android. Los topes contienen el costo pero no son una cuota por origen. Las alertas de Cloud Monitoring y el procedimiento de staging están en [certificación OAuth en staging](2026-12-19-certificacion-oauth-staging.md).

### QA local de la página

Arrancar Auth, Firestore y Functions con `demo-easy-expenses-privacy-http`. Servir una copia de `web/account-deletion/` en `127.0.0.1` con `config.example.json` copiado a `config.json`. El ejemplo usa los puertos `9099` y `5001` y el contacto reservado `privacy@example.test`. Registrar una cuenta sintética en Auth local, completar el recorrido y consultar el comprobante después de recargar sin sesión. No usar esa configuración para alojar la página pública.

### Recorrido en dispositivos

- **Android (S23):** usar la variante QA aislada y contar con confirmación explícita antes de instalar. Comprobar entrada desde Configuración y desde Preparación de datos; teclado y cancelación de autenticación; transferencia y cierre de Hogar; estado tras salir de la app; recordatorios atribuibles y nueva cuenta con el mismo correo de prueba.
- **iOS:** instalar un binario firmado por separado y repetir el recorrido, incluida la reautenticación con los proveedores habilitados en iOS. Revisar el resumen y el comprobante con Dynamic Type; probar la página pública en Safari sin la app.
