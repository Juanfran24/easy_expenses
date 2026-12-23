# Correos de cuenta con Resend · 2026-12-23

Implementado en local. No se envió ningún correo real ni se desplegó la función.

| Comprobación | Resultado |
|---|---|
| App (`test:ci`) | 2462 pruebas pasan |
| Funciones con emuladores de Auth, Firestore y Functions | 76 pasan, 1 omitida, que pasó aparte con su propio proyecto |
| Web (`test:web`) | 12 pasan |
| Tipos y lint | Sin errores |

- El código del enlace enviado cambia la contraseña y confirma la dirección en el emulador de Auth.
- Ocho solicitudes simultáneas: pasan cinco y tres se rechazan.
- La función sin configurar responde `FAILED_PRECONDITION`, y la app usa el correo de Firebase.

Sin comprobar: envío real por Resend, llegada a Gmail u Outlook, respaldo de Firebase con credenciales reales, contador por conexión en Google Cloud, y el recorrido en la app instalada.

[Configuración y límites](../../functions/emails/README.md)
