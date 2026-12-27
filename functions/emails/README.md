# Correos de cuenta

La función `sendAccountEmail` ([código](../accountEmail.js)) genera el enlace, lo pone en estas plantillas y lo envía con [Resend](https://resend.com/docs/api-reference/emails/send-email). Viven en `functions/` porque Firebase solo sube esa carpeta.

| Archivo | Asunto |
|---|---|
| `confirmar-correo.html` | Confirma tu correo en Platario |
| `contrasena-nueva.html` | Crea una contraseña nueva para Platario |

La función reemplaza `%LINK%`, `Hola, %DISPLAY_NAME%.` y `__SITIO__`. El nombre solo aparece si la persona ya confirmó su correo: cualquiera puede registrar una dirección ajena y escribir un mensaje en el nombre. Por eso la plantilla de confirmación no lo lleva.

## Configuración por proyecto

| Nombre | Tipo | Ejemplo |
|---|---|---|
| `RESEND_API_KEY` | Secreto | Clave con permiso solo de envío |
| `ACCOUNT_EMAIL_FROM` | `functions/.env.<proyecto>` | `Platario <cuenta@staging.platario.app>` |
| `ACCOUNT_EMAIL_SITE` | `functions/.env.<proyecto>` | Dirección publicada, sin barra final |

1. Verificar el dominio en Resend, sin activar el seguimiento de clics ni de aperturas: cambiaría los enlaces.
2. Crear el secreto **antes** de desplegar: `npx firebase functions:secrets:set RESEND_API_KEY --project <proyecto>`. Sin él, el despliegue de la función falla.
3. Activar el TTL de Firestore en `accountEmailLimits.expiresAt`. Sin él todo funciona, pero los contadores vencidos se acumulan.
4. En `web/account-deletion/config.json`, indicar en `appScheme` la app que abre el botón «Abrir Platario»: `platario` o, en staging, `platarioalertsqa`.
5. Publicar la web con `/cuenta`, después la función y por último la app.

## Respaldo y límites

- Sin configuración o si Resend falla, sale el correo de Firebase. Para la contraseña lo pide el servidor, así la respuesta no revela si la cuenta existe. Conviene apuntar la URL de acción de Firebase a `<sitio>/cuenta`.
- Cinco correos por hora y dirección. Para la contraseña, también treinta por hora y conexión.
- Los contadores guardan un código calculado con la clave, nunca el correo ni la dirección IP.
- Costo por solicitud: una o dos lecturas y una o dos escrituras en Firestore.

## Antes de producción

- Comprobar en staging que cada conexión tenga su propio contador: depende de cómo Google agregue la dirección en `x-forwarded-for`.
- Nombrar a Resend en la política de privacidad: recibe el correo y, si está confirmado, el nombre.
