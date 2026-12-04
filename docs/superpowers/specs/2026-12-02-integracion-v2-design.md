# Integración de la experiencia v2

El siguiente candidato para el S23 combina el Hogar ya probado con el rediseño local de autenticación, Inicio, navegación, Movimientos, transferencias y Plan. Reportes y Configuración conservan su diseño v2; cada pantalla muestra una sola cabecera.

## Enfoque

Integrar los cambios de interfaz y arranque que ya existen, en una copia aislada de Hogar. Corregir solo las cabeceras del APK anterior dejaría pantallas antiguas y el fallback. Importar todo el árbol local mezclaría recurrencia y cambios de integridad de pagos aún pendientes.

## Contrato

- Las cuatro pestañas montan solo superficies v2. El arranque espera al espacio preparado; si Firebase falla, ofrece reintento y cierre de sesión. Una cuenta marcada explícitamente para v1 recibe el mensaje de soporte y no abre v1. No se migran, modifican ni eliminan sus datos legados.
- Inicio, Reportes y Configuración usan su propia cabecera. Transferencias y Plan usan el diseño v2 y conservan las operaciones actuales. El detalle de movimientos y la sesión conservan la reacción al cambio de rol y a la baja que se probó en el S23.
- Plan de Hogar puede usar la misma presentación que Personal. El candidato no habilita el piloto de pagos de Hogar.
- Validar con datos sintéticos. No publicar ramas ni desplegar. El usuario ejecuta la prueba física en el S23.
