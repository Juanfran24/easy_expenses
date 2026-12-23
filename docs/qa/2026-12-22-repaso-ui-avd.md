# Repaso de la interfaz · Comprobación en Android

22 de diciembre de 2026. Pixel 4a virtual (Android 15), compilación de release contra los emuladores locales de Firebase, con datos de demostración.

| Qué | Resultado |
|---|---|
| Bienvenida, inicio de sesión, registro y recuperar contraseña | Bien; los pasos secundarios son enlaces de texto |
| Inicio, Movimientos, detalle y formulario | Bien |
| Pagos programados | Bien; muestra la cuota pendiente más antigua de cada pago |
| Reportes: mes actual, mes anterior y presupuesto superado | Bien |
| Montos ocultos en Inicio | Bien |
| Letra al 200 % en Inicio, Reportes, Pagos, Movimientos, detalle y formulario | Bien tras corregir dos fallos de Reportes: un monto partido en dos líneas y la gráfica abierta en el primer mes |
| Fecha y hora con el teléfono en otra zona horaria | Bien; abren en la fecha y hora del espacio |
| Barra de navegación con el teléfono en modo claro | Fondo oscuro. La app pide botones claros, pero el teléfono virtual los pinta según el modo del sistema, también en otras apps |

Pruebas automáticas: 2439 correctas. Tipos, lint y exportación de Android sin errores.

**Sin comprobar:** la frase nueva de la tarjeta de presupuesto en pantalla, teléfono físico, iOS, lector de pantalla, y Metas y Hogar con datos.
