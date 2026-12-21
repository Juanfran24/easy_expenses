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
| 6. Guardar desde la bandeja y tocar el aviso viejo | ✅ «Esta alerta ya no está disponible»; sigue habiendo 9 movimientos en Firestore, sin duplicado |
| 7. Tocar el aviso con un Hogar activo | ✅ «Esta alerta ya no está disponible»; el espacio activo no cambia y la alerta sigue en Personal |
| 8. Cerrar sesión con una alerta pendiente | ✅ El aviso muestra «no está disponible»; al volver a entrar no hay «Por revisar» |
| 9. Tocar un recordatorio de obligación | ✅ Solo abre la app (Inicio); no aparece la revisión |
| 10. Importar alerta (QA) | ✅ `hola` → «No reconocimos esta alerta»; el SMS de Bancolombia abre la revisión con $ 48.900 · 2026-12-04 · 13:12 |

Los pasos 6 a 10 se ejecutaron el 21 de diciembre de 2026. El hogar de prueba se creó con `createHousehold` contra el emulador y, en el paso 9, la obligación de prueba se ajustó en el emulador para que venciera en un minuto.

Observaciones (menores):
- El aviso usa el canal genérico de Expo (`expo_notifications_fallback_notification_channel`); conviene un canal propio «Alertas bancarias». El icono antiguo se debía a la carpeta `android/` sin regenerar y ya está corregido.
- En la revisión, «COP» se repite encima de «Monto en COP».
- Al cerrar sesión o cambiar de espacio, el aviso sigue en la barra del sistema aunque ya no sirva; conviene retirarlo al guardar, descartar o cerrar sesión.
- En un Hogar el texto «ya no está disponible» es impreciso: la alerta sigue en Personal.
