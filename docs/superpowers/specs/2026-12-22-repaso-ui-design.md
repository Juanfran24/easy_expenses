# Repaso de la interfaz · Diseño

Aprobado por el responsable el 22 de diciembre de 2026, sobre bocetos HTML.

## Para qué

Dejar la app más clara antes de la prueba cerrada: menos adornos y textos que explican lo evidente, y las mismas palabras, fechas, colores y letra en todas las pantallas.

## Qué cambia

- **Letra:** Figtree, en seis tamaños. Antes Android cambiaba los títulos y los saldos por la letra del sistema.
- **Formulario de movimientos:** uno solo para registrar y para revisar una alerta del banco, con la fecha y la hora en campos separados.
- **Bienvenida e inicio de sesión:** la tarjeta de eliminación pasa a ser una línea de texto, «¿Eliminaste tu cuenta? Consulta el estado», en las dos pantallas.
- **Pagos programados:** una sola tarjeta para Inicio y Plan, agrupada por estado, con filtros desplegables.
- **Detalle del movimiento:** sin «Publicado»; el autor solo aparece en un Hogar.
- **Reportes:** abre con cuánto se gastó y la diferencia con el mes anterior. El mes se cambia con flechas o tocando la gráfica. Las categorías y los presupuestos dicen cuánto cambió o cuánto falta.
- **Toda la app:** «pago programado» en lugar de «obligación», un formato de fecha, un verde y un rojo, y tres curvaturas de esquina.
- **Android:** barra de navegación oscura aunque el teléfono esté en modo claro.

## Decisiones

| Decisión | Por qué |
|---|---|
| El rojo de las barras es un paso más oscuro que el de los textos | Con el mismo rojo, las barras de ingresos y gastos no se distinguen bien con daltonismo |
| Reportes no muestra meses futuros aunque Inicio tenga uno elegido | Siempre estarían vacíos |
| La gráfica no se mueve al elegir un mes que ya está en ella | Así no cambia de sitio la barra que se acaba de tocar |
| La frecuencia de un pago solo aparece si se repite | «Una vez» no aporta nada |

## Fuera de alcance

- Las pantallas de la versión 1.
- Hogar, categorías y Metas con datos: reciben la letra, los colores y las esquinas, pero no se rediseñaron.
