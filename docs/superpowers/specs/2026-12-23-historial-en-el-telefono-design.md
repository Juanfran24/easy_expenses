# Historial guardado en el teléfono

**Estado:** diseño aprobado el 23 de diciembre de 2026. Implementación pendiente, a la espera del responsable.

## Problema

`useTransactions()` lee el historial completo al abrir la app, después de cada registro y al volver a una pantalla pasados 30 segundos. Reportes lo repite al confirmar el acceso. La cuota gratuita es de 50.000 lecturas al día para todos los usuarios.

## Diseño

- La primera vez descarga el espacio completo. Después muestra lo guardado y pide solo los movimientos con `updatedAt` posterior a la última sincronización, con unos minutos de solape.
- Base local `expo-sqlite` con SQLCipher. La clave va en `expo-secure-store` y la base queda fuera de las copias de seguridad.
- `updatedAt` pasa a ser la hora del servidor en la app, las funciones y las reglas (`request.time`). `accountDeletionWorker` también debe actualizarlo cuando cambia movimientos.
- Se borra al cerrar sesión, eliminar la cuenta o perder acceso a un espacio.
- Comprobación periódica: contar en el servidor y, si no coincide, descargar todo de nuevo. También ante una base dañada o un cambio de formato.
- Los movimientos se anulan, nunca se borran, así que un cambio siempre llega por `updatedAt`.

## Alcance

Inicio, cuentas, presupuestos, reportes y Excel. La lista de Movimientos sigue paginada en el servidor. Sin conexión solo se consulta; registrar sin conexión es una etapa posterior. El aviso «Sin conexión · datos de…» necesita boceto aprobado.

## Descartado

- **Archivo simple:** habría que reescribirlo entero con cada cambio.
- **Librería nativa de Firebase:** obliga a rehacer el acceso a datos antes de publicar.

## Antes de publicar la app

El cambio de `updatedAt` va antes de la primera versión pública. Orden: reglas, funciones, app. Requiere compilar de nuevo.
