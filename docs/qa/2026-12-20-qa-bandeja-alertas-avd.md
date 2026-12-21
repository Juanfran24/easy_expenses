# QA de la bandeja «Por revisar» y el aviso local · AVD · 20 de diciembre de 2026

Build de desarrollo (QA, `EXPO_PUBLIC_BANK_ALERT_QA=true`) en AVD Pixel_4a contra los emuladores de Firebase, con el usuario de `npm run seed:v2-demo`. Ejecutado por el agente con adb; `.env` restaurado al cerrar.

| Paso | Resultado |
|---|---|
| 1. Simular con notificaciones denegadas | ✅ Sin aviso del sistema; aparece «Por revisar (1)» |
| 2. Bandeja y Descartar | ✅ $ 4.000 · 03/12/2026 · 10:15 · TIENDA QA; Descartar la quita sin crear movimiento |
| 3. Simular con permiso | ✅ Aviso «Movimiento bancario detectado» / «Toca para revisar y completar el registro» (visibilidad privada) |
| 4. Toque con la app viva | ✅ Abre «Revisar movimiento» prellenado y sin tipo; cerrar sin guardar conserva «Por revisar (1)» |
| 5. Toque en frío (`am kill`) | ✅ Arranca y abre la revisión, sin pantalla en blanco |
| Guardar como Gasto (Nequi, Mercado) | ✅ «Movimiento guardado en Personal»; gastos del mes $ 390.000 → $ 394.000 |
| 6–10 (aviso viejo tras guardar desde la bandeja, Hogar, cerrar sesión, recordatorio de obligación, Importar alerta) | ⏳ Pendientes |

Observaciones (menores):
- El aviso usa el canal genérico de Expo (`expo_notifications_fallback_notification_channel`) y el icono por defecto; conviene un canal propio «Alertas bancarias».
- En la revisión, «COP» se repite encima de «Monto en COP».
