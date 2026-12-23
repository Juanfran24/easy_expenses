# Correos de cuenta

Plantillas de Firebase Authentication. Todavía no están publicadas.

| Archivo | Plantilla en Firebase | Asunto |
|---|---|---|
| `confirmar-correo.html` | Verificación de correo | Confirma tu correo en Platario |
| `contrasena-nueva.html` | Restablecer contraseña | Crea una contraseña nueva para Platario |

Antes de pegarlas en la consola, reemplazar `__SITIO__` por la dirección publicada, sin barra final. Firebase completa `%LINK%` y `%DISPLAY_NAME%`.

- La URL de acción de **todas** las plantillas es `__SITIO__/cuenta` ([código](../web/account-deletion/cuenta.mjs)).
- Con el servicio de correo de Firebase [solo se puede editar el cuerpo del correo de contraseña](https://firebase.google.com/docs/auth/customize-auth-emails). Para el de confirmación hace falta un servicio de envío propio; falta comprobar que la consola permita editarlo al configurar SMTP.
