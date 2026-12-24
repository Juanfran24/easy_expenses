# Correos de cuenta con Resend · 2026-12-23

Implementado en local y luego publicado en staging.

| Comprobación | Resultado |
|---|---|
| App (`test:ci`) | 2462 pruebas pasan |
| Funciones con emuladores de Auth, Firestore y Functions | 76 pasan, 1 omitida, que pasó aparte con su propio proyecto |
| Web (`test:web`) | 12 pasan |
| Tipos y lint | Sin errores |

- El código del enlace enviado cambia la contraseña y confirma la dirección en el emulador de Auth.
- Ocho solicitudes simultáneas: pasan cinco y tres se rechazan.
- La función sin configurar responde `FAILED_PRECONDITION`, y la app usa el correo de Firebase.

## Staging

- `staging.platario.app` verificado en Resend; función `sendAccountEmail` desplegada.
- Una dirección sin cuenta recibe la misma respuesta que una con cuenta.
- El correo de contraseña llegó a la bandeja Principal de Gmail, marcado como importante. El diseño se ve bien y el botón abre `/cuenta` (confirmado por el responsable).

## Galaxy S23

Platario Alertas QA contra staging, probada por el responsable:

- Funcionan la confirmación del correo, la recuperación de la contraseña y el inicio con Google.
- «Abrir Platario» no hacía nada: la web de staging llamaba a `platario://`, de la app oficial. Con `platarioalertsqa://` el teléfono abre la app de pruebas (comprobado por adb).

Sin comprobar: el botón corregido desde el navegador, icono de notificación, Outlook, respaldo de Firebase con credenciales reales y contador por conexión en Google Cloud.

[Configuración y límites](../../functions/emails/README.md)
