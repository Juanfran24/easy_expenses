# Autorización de privacidad para Android

## Objetivo

Antes de crear una cuenta de Easy Expenses, explicar para qué se usan sus datos y pedir una autorización expresa. Registrar la autorización de forma verificable para el lanzamiento en Google Play. Conservar las sesiones, el acceso con correo de las cuentas existentes y los datos de los espacios.

## Enfoques

- **Aprobado: aviso en el registro y antes de Google.** En Registro, una casilla sin marcar precede a **Crear cuenta**. Desde Registro e Inicio de sesión, el botón de Google abre el aviso antes de que el usuario elija una cuenta. Firebase puede crear una identidad desde cualquiera de las dos pantallas; el aviso podría aparecer también al entrar con una cuenta de Google existente.
- **Aviso solo en Registro.** Añade menos pasos, pero deja fuera las cuentas nuevas creadas desde Inicio de sesión con Google.
- **Aviso después de autenticar.** Permite distinguir cuentas nuevas, pero Firebase ya habría tratado sus datos; se reserva para recuperar una autorización cuyo registro no se pudo confirmar.

## Flujo

- Título **Uso de tus datos**. Texto: «Usamos tus datos de cuenta para darte acceso a Easy Expenses y sincronizar tus registros. Si compartes un Hogar, sus integrantes pueden consultar los datos de ese espacio según su rol». Enlace **Leer la política de privacidad**. La casilla dice «Autorizo el tratamiento de mis datos para estas finalidades». La confirmación de Google ofrece **Cancelar** y **Autorizar y continuar**.
- Mantener Midnight Emerald y la navegación actual. La casilla y el enlace tienen focos separados; el aviso de Google se puede cerrar con Atrás. Mostrar el boceto en navegador con datos sintéticos antes de editar el flujo real.
- Guardar el comprobante en el servidor bajo el UID autenticado: versión del aviso y fecha del servidor; no copiar el correo, credenciales ni datos financieros. Un reintento devuelve la misma evidencia. La eliminación de cuenta retira el comprobante junto con los datos del usuario.
- Si Firebase crea la identidad pero el servidor no confirma la autorización, no preparar Personal ni mostrar los espacios de esa sesión hasta resolverla. Reintentar el registro de la autorización sin volver a crear la identidad. Tras un reinicio, si no se puede atribuir inequívocamente el intento a esa sesión, pedir confirmación explícita antes de escribir evidencia; no trasladar autorizaciones entre cuentas.
- Validar correo y Google con cuentas sintéticas. Una compilación de tienda requiere la URL pública verificada y el texto final. El trabajo local no autoriza desplegar, instalar ni tocar cuentas reales.
