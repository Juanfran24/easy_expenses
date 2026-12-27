# Exportar a Excel · Diseño y comprobación en Android

22 de diciembre de 2026. Pixel 4a virtual (Android 15), compilación de release contra los emuladores locales de Firebase, con datos de demostración.

## Decisiones

- Se exporta un mes, un año o un rango de fechas completo, sin aplicar los filtros de la pantalla.
- Solo entran los movimientos publicados: los pendientes y los anulados no cambian ningún saldo.
- El saldo de cada cuenta se calcula al cierre del periodo o, si no ha terminado, al día de hoy. Por eso se lee todo el historial, y siempre del servidor: sin conexión el teléfono podría tener solo una parte.
- Las notas se escriben como texto; una que empiece por «=» no se ejecuta como fórmula.
- El archivo no da consejos tributarios ni menciona topes, que cambian cada año.
- «Guardar en el teléfono» usa un módulo nativo propio (`modules/save-file`). `expo-intent-launcher` no devuelve la dirección del documento creado, solo la descripción del resultado.

## Comprobación

| Qué | Resultado |
|---|---|
| Guardar un año y un rango; cancelar | Bien; al cancelar no se avisa de nada guardado |
| Abrir en Excel el archivo guardado por la app | Bien: fechas y montos reales, y cada hoja cabe a lo ancho de una página |
| Saldo total del archivo frente a Inicio | Coinciden |
| Compartir | Se abre el menú de Android con el archivo; no se envió a ninguna app |
| Letra al 200 % | Bien tras poner cada fecha en su fila |

Pruebas automáticas: 2453 correctas. Tipos y lint sin errores.

**Sin comprobar:** teléfono físico, iOS, lector de pantalla, Google Sheets y un historial de miles de movimientos.
