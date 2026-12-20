# Diagnóstico de avisos bancarios en el S23 · 20 de diciembre de 2026

Fase 0 del [diseño de detección de alertas bancarias](../superpowers/specs/2026-12-19-deteccion-alertas-bancarias-design.md).

## Ejecución

- Dispositivo: Samsung S23 (SM-S911B), Android 17, perfil principal.
- Herramienta: APK aislado `qa.easyexpenses.bankpush` (`scripts/qa/bank-push`, construido con `build.ps1`; pruebas de `PushFields` en verde). Sin permisos ni acceso a internet; registra solo indicadores booleanos, nunca contenido.
- Instalado con autorización expresa del responsable. Al terminar se retiró el acceso a notificaciones y se desinstaló.
- La pantalla de bloqueo no ocultaba el contenido de las notificaciones.

## Resultados

| Movimiento real | Canal observado | Indicadores |
|---|---|---|
| Transferencia Nequi → Bancolombia | SMS de Bancolombia; ningún aviso de app | — (el probe no lee SMS) |
| Transferencia Bancolombia → Nequi | SMS de Bancolombia; ningún aviso de app | — |
| Bre-B Nu → Nequi · aviso de Nu (envío) | Notificación `com.nu.production` | título, texto y texto ampliado; dígitos y `$`; sin `COP`; sin elipsis; no oculto |
| Bre-B Nu → Nequi · aviso de Nequi (recepción) | Notificación `com.nequi.MobileApp` | título y texto, sin texto ampliado; dígitos y `$`; sin `COP`; sin elipsis; no oculto |

## Conclusiones

1. **Bancolombia notifica estos movimientos por SMS, no por la notificación de su app**. Para Bancolombia el canal SMS es imprescindible; con la decisión de lanzamiento (v2 con push, SMS tras la aprobación de Play), Bancolombia llega con la actualización de SMS.
2. **Nu y Nequi entregan el texto completo** en la notificación. Orígenes habilitados para el canal push: `com.nu.production` (leer `EXTRA_BIG_TEXT` con respaldo en `EXTRA_TEXT`) y `com.nequi.MobileApp` (`EXTRA_TEXT`).
3. **Nequi no notificó el envío**, solo la recepción.
4. **Una misma operación entre bancos genera dos avisos** (Nu envío + Nequi recepción) con segundos de diferencia: caso real para la deduplicación entre canales. Ojo: son el lado de salida y el de entrada de una misma transferencia entre cuentas propias; el borrador único debería proponer «Entre mis cuentas».
5. La moneda aparece como `$`, no como `COP`.

## Pendiente

- Ejemplos anonimizados (estructura real, datos ficticios) de los dos SMS de Bancolombia y de las notificaciones de Nu y Nequi, como fixtures del extractor (Task 2).
- No probado: compras con tarjeta, pagos, avisos de Bancolombia app en otros tipos de movimiento, ni bloqueo con «Ocultar contenido».
