# Verificación de Headless JS para alertas bancarias · 21 de diciembre de 2026

**Decisión: B.** Kotlin recibe el aviso y despierta una tarea Headless JS que ejecuta el extractor de TypeScript. No hace falta portar el extractor a Kotlin (C). El criterio era cambiar a C si el S23 fallaba más de 1 de 5 intentos o tardaba más de 10 s: detectó todos los intentos válidos en menos de 1 s.

## Qué se probó

App desechable `com.easyexpenses.app.alertsqa`, build release con el bundle embebido, sin Metro. Un `NotificationListenerService` acepta solo avisos de `com.android.shell` y arranca un `HeadlessJsTaskService`. La tarea usa el código real de la rama: `readBankAlertDraft`, `saveDetectedDraft` y `notifyDetectedDraft`. Datos de los emuladores locales de Firebase. El registro solo contiene etapas y milisegundos.

Tiempo: desde la publicación del aviso de prueba hasta que termina `notifyDetectedDraft`.

| Dispositivo y situación | Detectados | Tiempo |
|---|---|---|
| AVD API 35, segundo plano | 6 de 6 | 298–586 ms |
| AVD API 35, proceso cerrado (JS sin cargar) | 5 de 5 | 1.006–1.102 ms |
| AVD API 35, aún arrancando tras reiniciar | 1 de 1 | 10.863 ms |
| S23 (Android 17), segundo plano | 5 de 5 | 262–358 ms |
| S23, proceso cerrado | 5 de 5 | 565–815 ms |
| S23, proceso cerrado y batería restringida | 5 de 5 | 595–839 ms |

En el S23 el responsable tocó el aviso y se abrió «Revisar movimiento» prellenado. En el AVD también, con un solo aviso y con uno individual dentro de un grupo.

## Método

- `am kill` no sirve: mientras el listener está conectado, Android mantiene vivo el proceso.
- Cierre en frío en el AVD: desconectar el listener, `am kill` y reconectarlo. En el S23: dos intentos con `am crash` y el resto reinstalando el mismo APK, que cierra el proceso sin contar como caída.
- Batería restringida: `RUN_ANY_IN_BACKGROUND ignore` y bucket `restricted` por adb. Restaurado al terminar.
- Intentos descartados: los posteriores a varias muertes provocadas seguidas, en ambos dispositivos. Android aplazó el reinicio del servicio (1, 4, 16 y 64 s en el AVD; 30 min en el S23), así que el proceso no existía cuando llegó el aviso.

## Límites

- Avisos sintéticos con texto de Bancolombia; no se probó con apps bancarias reales, SMS ni tras reiniciar el S23.
- El caso del AVD recién reiniciado superó los 10 s con el emulador aún arrancando. Conviene medir un reinicio real en la fase 3.
- La restricción de batería se aplicó por adb, no desde Ajustes de Samsung ni durante horas.

## Hallazgos

- **Huecos por caídas:** los avisos que llegan mientras Android retrasa el reinicio se pierden si no se leen los activos al reconectar.
- **Avisos agrupados:** con 4 o más, Android crea un resumen cuyo toque solo abre la app.
- **Icono antiguo:** el build usaba el icono de la v1 porque la carpeta local `android/` se generó el 5 de noviembre, antes de los iconos del 17 de diciembre. Se corrige con `npx expo prebuild --platform android` siempre que cambien iconos o plugins. El responsable confirmó el icono nuevo en el S23.
