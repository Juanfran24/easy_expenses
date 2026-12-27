# Lista de salida · Platario para Android

Todo lo que falta, en orden, desde el 24 de diciembre de 2026 hasta publicar. Sustituye a las listas de pendientes de los documentos anteriores; el detalle sigue en ellos y aquí se enlaza.

- **[PC]** bloquea la prueba cerrada. **[P]** solo bloquea producción.
- **Responsable** lo hace en persona. **Claude con autorización** lo ejecuta después de un «sí» para ese paso. **Abogado** revisa.
- Los comandos son para PowerShell, desde la raíz del repositorio. Todos llevan `--project`: sin él, Firebase usa producción.
- Un cambio posterior en reglas, funciones o app obliga a repetir desde el punto que corresponda.

## A. Empezar ya: depende de otros

- [ ] **1. Cuenta de Play Console** · [PC] · Responsable
  - Cuenta personal, pago único de USD 25 con tarjeta, verificación de identidad y de un teléfono Android con la app de Play Console ([requisitos][play-cuenta]).
  - *Se comprueba:* Play Console deja crear una app.
- [ ] **2. Política y términos** · [PC] · Responsable y Abogado
  - Completar domicilio, teléfono, vigencia y lo demás marcado «Pendiente»; revisar la divulgación de alertas, la prueba del consentimiento y el envío de datos fuera de Colombia. Preguntas ya preparadas: [privacidad](2026-12-05-privacidad-y-tiendas.md#decisiones-pendientes).
  - Después, quitar el aviso de borrador y `noindex` ([pasos](../tienda/declaraciones.md#antes-de-publicar-la-política-y-los-términos)).
  - *Se comprueba:* no hay resultados en

    ```powershell
    Select-String -Path web\account-deletion\privacidad.html, web\account-deletion\terminos.html -Pattern 'data-pendiente="|id="borrador"|noindex'
    ```
- [ ] **3. Decisiones de la ficha** · [PC] · Responsable
  - Edad, funciones financieras y dudas de seguridad de los datos: [declaraciones](../tienda/declaraciones.md). Versión visible: `2.0.0`, la misma de la publicación del repositorio.
- [ ] **4. Conseguir 16 a 18 personas** · [PC] · Responsable
  - Mensajes y pasos en [prueba cerrada](../tienda/prueba-cerrada.md). Los correos no van al repositorio.

## B. Probar la versión final en staging

- [ ] **5. Publicar en staging, en este orden** · [PC] · Claude con autorización
  - Incluye lo que ya faltaba: la web de eliminación con «espacio» y el nombre «Miembro del espacio».
  - **Las reglas nuevas rompen las versiones de prueba ya instaladas.** Exigen que la fecha de cambio de cada movimiento la ponga el servidor; una app anterior no podrá crear, editar ni anular movimientos, ni marcar pagos en el espacio Personal. Instalar la del punto 6 justo después.

    ```powershell
    npx firebase deploy --only firestore:indexes --project easy-expenses-staging
    npx firebase deploy --only firestore:rules --project easy-expenses-staging
    npx firebase deploy --only hosting --project easy-expenses-staging
    npx firebase deploy --only functions --project easy-expenses-staging
    ```
  - *Se comprueba:* igual que en los puntos 9, 10, 12 y 14, con el proyecto de staging. Antes de `hosting`, `web/account-deletion/config.json` debe ser el de staging.
- [ ] **6. Recorrido en el S23 con «Platario Prueba»** · [PC] · Responsable; Claude genera el APK con autorización
  - [Generar el APK](../ENTORNOS.md#generar-el-apk). Instalarlo requiere un «SI» para esa variante.
  - Repetir lo que nunca se comprobó en un teléfono: aviso de recordatorio y su icono, permiso denegado, botón «Abrir Platario» desde el navegador, TalkBack y exportar con muchos movimientos.
  - *Se comprueba:* cero fallos graves y saldos que cuadran.

## C. Preparar producción (`easy-expenses-api`)

- [ ] **7. Plan Blaze y alertas de gasto** · [PC] · Responsable
  - Sin Blaze no hay Functions, y sin Functions nadie puede registrarse. Vincular la facturación en Firebase → Uso y facturación.
  - Google Cloud → Facturación → Presupuestos: 1 USD para el proyecto, con avisos al 50, 90 y 100 %. **Avisa, no corta el gasto.** Decidir si se quiere un corte automático: desvincular la facturación también apaga la app.
  - *Se comprueba:* Firebase muestra «Blaze» y el correo de prueba del presupuesto llega.
- [ ] **8. Copia y estado anterior** · [PC] · Claude con autorización
  - Producción tiene las reglas de agosto y 26 cuentas de la versión anterior. Confirmar que nadie ajeno a las pruebas necesita su historial ([auditoría](2026-12-12-road-to-prod-android.md#auditoría-legada-de-producción--13-de-diciembre-colombia)).

    ```powershell
    npx firebase firestore:backups:schedules:create --database "(default)" --recurrence DAILY --retention 30d --project easy-expenses-api
    npx firebase firestore:backups:schedules:list --database "(default)" --project easy-expenses-api
    ```
  - La política promete borrar las copias a los 30 días: no usar otro plazo.
  - *Se comprueba:* aparece una copia diaria de 30 días. Las reglas anteriores quedan en Firestore → Reglas → historial, por si hay que volver.
- [ ] **9. Índices y caducidades** · [PC] · Claude con autorización

    ```powershell
    npx firebase deploy --only firestore:indexes --project easy-expenses-api
    ```
  - **Nunca `--force`.** Si pregunta por borrar índices o configuraciones que no están en el archivo, responder «No» y revisar cuáles son.
  - `firestore.indexes.json` incluye la caducidad (`expiresAt`) de `accountDeletions`, `accountDeletionReceipts`, `accountDeletionGooglePreviews` y `accountEmailLimits`. Ya no hace falta activarla a mano.
  - *Se comprueba:* este comando muestra 8 índices compuestos, 17 campos en `fieldOverrides` y cuatro veces `"ttl": true`.

    ```powershell
    npx firebase firestore:indexes --project easy-expenses-api
    ```

    El comando no dice si ya funcionan. En la consola, los 8 índices deben estar «Habilitado» y las 4 políticas de TTL «Activo»; puede tardar más de diez minutos. En Cloud Shell: `gcloud firestore fields ttls list --project=easy-expenses-api`. Sin los índices, Reportes no abre los movimientos: los emuladores no lo detectan.
- [ ] **10. Reglas** · [PC] · Claude con autorización
  - Antes: `npm run test:rules` en verde. Van antes que las Functions porque congelan las escrituras de una cuenta que se está eliminando.

    ```powershell
    npx firebase deploy --only firestore:rules --project easy-expenses-api
    ```
  - *Se comprueba:* la consola muestra la fecha de hoy y el mismo texto que `firestore.rules`.
- [ ] **11. Firebase Authentication** · [PC] · Responsable
  - Correo y Google habilitados. En Configuración → Dominios autorizados, añadir `platario.app`.
  - Plantillas: nombre «Platario», idioma español y URL de acción `https://platario.app/cuenta`. Es el respaldo si falla Resend.
  - **Protección contra enumeración de correos:** Configuración → Acciones del usuario. Activarla primero en staging. Sin ella, cualquiera puede preguntar a Firebase si un correo tiene cuenta.
    - El registro llama a `fetchSignInMethodsForEmail`. Con la protección, [esa consulta deja de devolver métodos][enumeracion] y la app sigue adelante; la creación de la cuenta responde que el correo ya existe y se ve el mismo mensaje que hoy.
    - Al entrar, un correo inexistente y una contraseña incorrecta dan el mismo error, que la app ya muestra igual.
    - El registro seguirá diciendo que un correo existe: la protección no cubre ese caso.
  - *Se comprueba, en staging y después en producción:* registrarse con un correo que ya tiene cuenta muestra «Este correo ya está registrado» y no deja al usuario a medias; entrar con una contraseña mala muestra «El correo o la contraseña no coinciden».
- [ ] **12. Dominio y web** · [PC] · Responsable (DNS) y Claude con autorización
  - Firebase → Hosting → Añadir dominio personalizado `platario.app`, y poner en el DNS los registros que indique.
  - `web/account-deletion/config.json` no se versiona y **se publica el que esté en el disco**; hoy es el de staging. Guardarlo aparte y crear el de producción: configuración web de `easy-expenses-api`, `googleClientId` de producción, `"appCheckSiteKey": ""`, `"privacyPolicyUrl": "./privacidad"`, correo de soporte y `"appScheme": "platario"`. Al terminar, devolver el de staging.

    ```powershell
    npx firebase deploy --only hosting --project easy-expenses-api
    Invoke-RestMethod https://platario.app/config.json | Select-Object appScheme, @{ n = "proyecto"; e = { $_.firebase.projectId } }
    ```
  - *Se comprueba:* devuelve `platario` y `easy-expenses-api`. `/`, `/cuenta`, `/privacidad` y `/terminos` abren sin sesión y desde otra red. Si `/privacidad` no responde, la app no deja registrarse.
- [ ] **13. Correo con Resend** · [PC] · Responsable
  - Verificar `platario.app` en Resend (SPF, DKIM y DMARC), sin seguimiento de clics ni aperturas. El plan gratuito admite 3 dominios y 100 correos al día ([precios][resend]); al superarlo sale el correo de Firebase.
  - Crear una clave **solo de envío** para producción, distinta de la de staging, y los dos secretos. El primero la pide sin mostrarla:

    ```powershell
    npx firebase functions:secrets:set RESEND_API_KEY --project easy-expenses-api
    node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))" | npx firebase functions:secrets:set DELETION_GOOGLE_NONCE_SECRET --data-file - --project easy-expenses-api
    ```
  - Crear `functions/.env.easy-expenses-api`, que Git ignora:

    ```
    DELETION_GOOGLE_CLIENT_ID=<cliente OAuth web de producción>
    DELETION_MAX_INSTANCES=3
    DELETION_ENFORCE_APP_CHECK=false
    ACCOUNT_EMAIL_FROM=Platario <cuenta@platario.app>
    ACCOUNT_EMAIL_SITE=https://platario.app
    ```
  - *Se comprueba:* Resend muestra el dominio verificado. [Detalle](../../functions/emails/README.md).
- [ ] **14. Functions** · [PC] · Claude con autorización
  - Son ocho, incluida `recordPrivacyConsent`: sin ella el registro no termina y las alertas bancarias no se activan. **Antes que la app.**

    ```powershell
    npx firebase deploy --only functions --project easy-expenses-api
    npx firebase functions:list --project easy-expenses-api
    ```
  - Los índices del punto 9 deben estar habilitados: sin ellos, eliminar una cuenta falla.
  - La primera vez pueden fallar las dos que reaccionan a Firestore mientras Google prepara permisos: repetir el comando.
  - *Se comprueba:* la lista muestra las ocho y Cloud Logging no tiene errores de arranque.
- [ ] **15. Acceso con Google** · [PC] · Responsable
  - Cliente OAuth **web** de producción: orígenes `https://platario.app` y `https://easy-expenses-api.firebaseapp.com`. Es el mismo ID en `config.json`, `DELETION_GOOGLE_CLIENT_ID` y `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB`.
  - Pantalla de consentimiento: nombre «Platario», correo de soporte, dominio y política, y estado **«En producción»**. En «Prueba» solo entran las personas de una lista.
  - Firebase → Tus apps → Android `app.platario`, con la SHA-1 de la clave **de subida**, que muestra `npx eas-cli@latest credentials --platform android`. Falta otra huella: punto 21.
  - No hace falta `google-services.json`. No registrar la huella del `debug.keystore`.
  - *Se comprueba:* en Google Cloud → Credenciales hay un cliente Android para `app.platario`.
- [ ] **16. App Check: dejarlo sin exigir** · Responsable
  - **La app no lo integra** y no envía tokens. Si se exige en Firestore, Authentication o Functions, deja de funcionar para todo el mundo. No bloquea la salida; el plan está en [App Check](APP_CHECK_ENFORCEMENT.md).
  - Mientras tanto protegen las reglas, el límite de correos y el tope de instancias de `sendAccountEmail` y de las dos de eliminación. Las demás Functions no fijan tope: de ahí la importancia de las alertas.
  - *Se comprueba:* `npx firebase appcheck:services:list --project easy-expenses-api` no muestra nada como `Enforced`.
- [ ] **17. Alertas de uso** · [PC] · Responsable
  - Cloud Monitoring: errores e invocaciones de Functions, con los [valores de partida](2026-12-19-certificacion-oauth-staging.md#despliegue-requiere-autorización-expresa-en-este-orden).
  - *Se comprueba:* una notificación de prueba llega al correo.

## D. Compilar

- [ ] **18. Variables en EAS** · [PC] · Responsable
  - Las ocho de [Compilación de producción](../ENTORNOS.md#8-compilación-de-producción), en el entorno `production` de expo.dev, como «Plain text» o «Sensitive». `EXPO_PUBLIC_PRIVACY_POLICY_URL` es `https://platario.app/privacidad`.
  - Comparar a mano la clave de API y el número del proyecto con los de la app web de `easy-expenses-api`: la compilación no puede saber si son los correctos.
  - *Se comprueba:* este comando muestra la configuración y no un error.

    ```powershell
    $env:EXPO_NO_DOTENV = "1"
    npx eas-cli@latest env:exec production "set EAS_BUILD_PROFILE=production&& npx expo config --type public"
    ```
- [ ] **19. Generar el AAB** · [PC] · Claude con autorización
  - Con las comprobaciones completas en verde y `git status --short` vacío: EAS sube también los archivos sin confirmar.

    ```powershell
    npx eas-cli@latest build:version:get --platform android --profile production
    npx eas-cli@latest build --platform android --profile production
    ```
  - *Se comprueba:* [revisar el AAB](../ENTORNOS.md#revisar-el-aab): paquete, permisos, copias apagadas y proyecto. Sin `RECEIVE_SMS`.

## E. Google Play

- [ ] **20. Crear la app y subir el AAB como borrador** · [PC] · Responsable
  - Play Console → Crear app: «Platario», español de Latinoamérica, app, gratis. El paquete no se puede cambiar después de subir el primer archivo.
  - La primera vez, subir el AAB a mano en **Prueba interna**. Así no hace falta crear una clave de servicio. Más adelante, con esa clave guardada en EAS:

    ```powershell
    npx eas-cli@latest submit --platform android --profile production --latest
    ```
  - *Se comprueba:* Play no muestra errores. Anotar si pide una declaración por el acceso a notificaciones ([pendiente](2026-12-21-declaraciones-play-alertas.md#1-acceso-a-notificaciones)).
- [ ] **21. Huella de la firma de Play** · [PC] · Responsable
  - Google vuelve a firmar la app con su clave. Copiar la SHA-1 de «Clave de firma de la app» ([dónde está][play-firma]) y añadirla a `app.platario` en Firebase, junto a la de subida. Si Play muestra varias claves de firma, añadirlas todas.
  - *Se comprueba:* el acceso con Google funciona en la app instalada **desde Play**. Sin esto falla solo ahí.
- [ ] **22. Prueba interna en el S23** · [PC] · Responsable
  - Desinstalar antes cualquier `app.platario` anterior: la firma es otra.
  - Registro por correo y con Google, confirmación, contraseña nueva, un gasto, un pago programado con recordatorio, un espacio compartido, exportar, detección con un aviso inventado, y eliminar una cuenta sintética desde la app y desde la web.
  - *Se comprueba:* en Authentication y Firestore de producción aparecen y desaparecen los datos esperados. Los correos llegan de `cuenta@platario.app`.
  - Quien esté en la prueba interna [no recibe la cerrada][play-pruebas]: salirse antes de pasar a ella.
- [ ] **23. Ficha y contenido de la app** · [PC] · Responsable
  - Textos, capturas e imágenes: [ficha](../tienda/ficha.md). Formularios: [declaraciones](../tienda/declaraciones.md).
  - Cuenta sintética para la revisión, con el correo confirmado; la contraseña solo en Play Console.
  - *Se comprueba:* el panel de Play Console no tiene tareas pendientes y la política y la página de eliminación abren desde sus enlaces.
- [ ] **24. Abrir la prueba cerrada** · Responsable
  - Pasar el mismo AAB a Prueba cerrada, para Colombia, con la lista de correos. Google lo revisa antes de activarlo.
  - Hacen falta **12 personas inscritas 14 días seguidos**, contados desde que se inscribe la número 12 ([norma y plan de cada día](../tienda/prueba-cerrada.md)).
  - *Se comprueba:* Play Console cuenta 12 o más.

## F. Solo para producción

- [ ] **25. Términos y contenido compartido** · [P] · Responsable
  - Decidir si se aceptan los términos al registrarse y si se añade «Reportar un problema» en los espacios ([motivo](../tienda/declaraciones.md#contenido-generado-por-usuarios)). Cambia pantallas: necesita boceto aprobado.
- [ ] **26. Facturación de pago** · [P] · Responsable
  - La prueba gratuita de Google Cloud empezó el 19 de diciembre y dura 90 días: hacia el **19 de marzo de 2027** se detendrían las Functions y nadie podría registrarse. Convertir antes la cuenta en cuenta de pago y revisar el presupuesto.
- [ ] **27. Pedir acceso a producción** · [P] · Responsable
  - Tras los 14 días, con las [respuestas preparadas](../tienda/prueba-cerrada.md#preguntas-para-pedir-el-acceso-a-producción). Google suele contestar en 7 días.
- [ ] **28. Publicar** · [P] · Responsable; Claude con autorización si hay algo que desplegar
  - Si hubo cambios durante la prueba: índices → reglas → web → Functions → app, primero en staging.
  - Activar «Publicación gestionada» para elegir el momento. Empezar por Colombia.
  - *Se comprueba:* instalar desde la ficha pública con una cuenta ajena a las pruebas y registrar un gasto.
- [ ] **29. Primeras 72 horas** · Responsable y Claude (solo lectura, con autorización)
  - Revisar Android Vitals, errores de Functions, gasto, correos rebotados en Resend y el buzón de soporte. Ante diferencias de saldos o permisos, detener la distribución y seguir el [procedimiento de recuperación](2026-12-12-road-to-prod-android.md#07--seguridad-y-datos).
  - Activar la renovación automática de `platario.app`.

## Fuera de esta versión

SMS del banco (requiere [aprobación de Google](2026-12-21-declaraciones-play-alertas.md#2-declaración-del-permiso-de-sms)), iOS, historial en el teléfono y App Check en la app.

[play-cuenta]: https://support.google.com/googleplay/android-developer/answer/6112435?hl=es
[play-firma]: https://support.google.com/googleplay/android-developer/answer/9842756?hl=es
[play-pruebas]: https://support.google.com/googleplay/android-developer/answer/9845334?hl=es
[enumeracion]: https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection?hl=es-419
[resend]: https://resend.com/pricing
