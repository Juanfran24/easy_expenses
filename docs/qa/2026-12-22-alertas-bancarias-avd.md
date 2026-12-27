# QA de la detección automática en emulador (22 de diciembre de 2026)

Plan: `docs/superpowers/plans/2026-12-21-alertas-bancarias-fase-3-5.md`, Task 8.

## Entorno

- Emulador Pixel 4a, Android 15, APK release x86_64 con el canal SMS y el origen de QA activos.
- Auth, Firestore y Functions en emuladores locales, proyecto `demo-easy-expenses-qa`. Sin contacto con staging ni producción.
- Los avisos se publican con `cmd notification post` desde `com.android.shell`, y los SMS con `adb emu sms send`. Los textos son ficticios, con la estructura del diagnóstico del 20 de diciembre.
- «App cerrada» significa que el proceso se terminó con `kill -9` y se comprobó que no existía antes de enviar la alerta.

## Resultados

| Caso | Resultado |
|---|---|
| Rechazar la divulgación («Ahora no») | Sigue «Desactivada» |
| Cancelar mientras responde el servidor | No se activa; queda el registro de consentimiento en el servidor, como está documentado |
| Aceptar y volver de Ajustes sin conceder | «Falta el permiso de Android» |
| Conceder en Ajustes con el proceso terminado | Al abrir la app pasa a «Activada» |
| Negar los avisos dos veces | «Permitir avisos» abre los ajustes de la app |
| Alerta sin permiso de avisos | No hay aviso, pero la alerta queda en «Por revisar» |
| Una alerta, app cerrada | Aviso individual; al tocarlo se abre «Revisar movimiento» |
| Cuatro alertas, app cerrada | Cuatro borradores y un aviso agrupado que abre la bandeja; sin servicio ni wake lock al terminar |
| Publicidad con montos | Se ignora |
| Descartar | Pide confirmación; «Conservar» no cambia nada; «Sí, descartar» quita solo esa alerta |
| Aviso al descartar | Pasa de plural a singular y desaparece con la última |
| Guardar como gasto | Se crea un movimiento; el mismo SMS recibido después no reaparece |
| SMS: negar el permiso | «Falta el permiso de Android» |
| SMS bancario, app cerrada | Detectado |
| SMS largo en varias partes | Detectado |
| SMS personal con un monto | Se ignora |
| Mismo movimiento por SMS y notificación | Un solo borrador |
| Retirar el acceso a notificaciones | El canal se apaga y el aviso siguiente no se lee; devolver el acceso no lo reactiva solo |
| Apagar el canal con alertas pendientes | Se conservan y no entra ninguna nueva |
| Reinicio del dispositivo | Notificación y SMS detectados sin abrir la app |
| Tocar el aviso desde un Hogar | «Esta alerta está en tu espacio Personal», sin mostrar datos |
| Cerrar sesión | Borra pendientes, retira el aviso y apaga ambos canales; el SMS siguiente se ignora |
| Servidor inaccesible, app cerrada | La alerta se detecta y se guarda; al tocar el aviso se ve la pantalla de error, sin decir que la alerta se perdió |
| Reintentar con el servidor de vuelta | Abre «Por revisar» con las alertas intactas. Hicieron falta dos reintentos: en el primero Firestore aún daba la conexión por caída |
| Cerrar sesión desde la pantalla de error | Avisa de que se borran las alertas pendientes y se apaga la detección |

Los tres últimos casos se probaron con el APK compilado en `a0d9929`, y los anteriores con el de `0e0343f`. «Servidor inaccesible» se simuló retirando `adb reverse`; no se probó el modo avión.

## Prueba en el S23 con avisos reales

Variante `alertsqa` contra staging, Android 17, con `recordPrivacyConsent` desplegada antes. Resultado comunicado por el responsable:

- Una transferencia de Nu a Nequi, y otra al revés, generaron avisos de las dos apps y **un solo movimiento** cada una. Es la unión entre orígenes del diseño. El coste es que dos movimientos distintos con el mismo monto y casi la misma hora también se unirían.
- El canal SMS no se probó en el teléfono.
- Sonido y vibración no se pudieron valorar: el teléfono estaba en silencio.

## Suites automáticas

En `a0d9929`: app 1913/1913. En `94a74c3`: reglas de Firestore 216/216, Functions 60/60 y web 6/6; los cambios posteriores no tocan esas partes.

Las pruebas de Functions necesitan los emuladores `auth,firestore,functions`, `--test-concurrency=1` y un proyecto por grupo: `demo-easy-expenses-household` para `household*` y `demo-easy-expenses-privacy-http` para `accountDeletion*` y `privacyConsent*`. En paralelo o sin el emulador de Functions dan fallos falsos.

## Hallazgos

1. **Interruptor apagado sin pista visible.** Afectaba a `AppSwitch`, compartido por cinco pantallas. Corregido y comprobado en el emulador en la pantalla de detección.
2. **El diálogo de cerrar sesión no decía la verdad.** Prometía no eliminar datos guardados, pero borra las alertas pendientes y apaga la detección. Corregido: el texto nuevo aparece solo si hay algo que perder. Comprobadas ambas versiones en el emulador.
3. **Un aviso idéntico republicado crea un segundo borrador.** Decisión consciente: se prefiere un duplicado visible a perder una compra real. Hay que contrastarlo con avisos reales que el banco actualice.

## Sin verificar

- SMS reales en un teléfono físico.
- Avisos reales que el banco actualiza después de publicarlos.
- Sonido y vibración percibidos. Aquí solo se comprobó el contenido del aviso.
- Ahorro de batería de Samsung con la app en reposo durante horas.
- Interruptor deshabilitado: con los colores nuevos puede parecer activo. No se vio en pantalla.
- Arranque en iOS tras la carga diferida de `index.js`: debe probarse antes de publicar esa versión.
