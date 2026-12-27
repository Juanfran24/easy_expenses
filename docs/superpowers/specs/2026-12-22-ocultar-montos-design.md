# Ocultar montos · Diseño

Aprobado por el responsable el 22 de diciembre de 2026.

## Para qué

Abrir la app delante de otras personas sin mostrar cuánto dinero se tiene. Protege de miradas; no es un bloqueo: quien tenga el teléfono desbloqueado puede volver a mostrar los montos.

## Comportamiento

- Botón de ojo en la cabecera compartida, junto al menú, en las cuatro pestañas. Un toque oculta o muestra todos los montos de la app.
- El monto se sustituye por el símbolo de la moneda y seis puntos fijos (`$ ••••••`), para que la longitud no revele nada.
- Se conservan los signos, los colores, los porcentajes y la forma de las gráficas. La escala escrita de la gráfica de tendencia se quita, porque es un monto.
- La preferencia se guarda en el teléfono, no por cuenta. Empieza visible. Hasta leerla, los montos van ocultos, para que no se vean un instante al abrir.
- Siguen visibles donde hay que decidir: al registrar o editar, en «Por revisar» y en las confirmaciones (anular un movimiento, deshacer un pago).
- El lector de pantalla dice «monto oculto» en lugar de los puntos.

## Opciones consideradas

| Opción | Por qué |
|---|---|
| **Un interruptor para toda la app** (elegida) | Un toque, y no queda ningún monto a la vista |
| Ocultar solo el saldo de Inicio | Más rápida, pero deja a la vista el resto |
| Tocar cada monto para verlo | Muchos toques, y choca con las filas que abren un detalle |

## Fuera de alcance

- El monto de los recordatorios de pagos en la notificación.
- Bloqueo con huella o código, y ocultar la vista previa en aplicaciones recientes.
