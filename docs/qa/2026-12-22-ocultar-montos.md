# QA de ocultar montos (22 de diciembre de 2026)

[Diseño](../superpowers/specs/2026-12-22-ocultar-montos-design.md) · [Plan](../superpowers/plans/2026-12-22-ocultar-montos.md)

Versión `738c0c0`. Pixel 4a virtual, API 35, build release contra emuladores locales con datos inventados. No se probó en iOS ni en un teléfono físico.

| Caso | Resultado |
| --- | --- |
| Tocar el ojo en Inicio | Todos los montos cambian a la vez |
| Inicio, Movimientos, Reportes, Cuentas, Pagos y Presupuestos | Ninguna cifra a la vista, ni en las etiquetas para el lector de pantalla |
| Reiniciar la app | Siguen ocultos |
| Detalle de un movimiento | Monto oculto |
| Confirmación de anular | Muestra el monto real |
| Letra al 200 % | La cabecera cabe y los botones no se solapan |

Metas no tenía datos de ejemplo; las tarjetas usan el mismo formateador. No se escuchó TalkBack: se comprobaron las etiquetas que lee.

Pruebas automáticas: 208 suites y 2.424 pruebas de Jest, tipos y lint sin errores. No cambian reglas ni Functions.
