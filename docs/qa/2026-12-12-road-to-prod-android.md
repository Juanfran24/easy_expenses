# Easy Expenses v2.0 — Road to Prod (Android)

**Alcance:** finanzas Personales y de Hogar, movimientos manuales, planificación, reportes, privacidad y avisos locales. La detección bancaria por SMS o push queda para otro release. Su trabajo se conserva en `opencode-v2-importar-alertas`, fuera de la integración y del AAB de v2.0.

## Sesión 01 · Inventario de lanzamiento

| Elemento | Evidencia y decisión |
| --- | --- |
| Base remota | `git ls-remote` confirmó `DEV` en `7b08e51` (PR #39), `main` en `eb24470` y `opencode-v2-integracion` en `e11eb94`. `DEV` local diverge 10/1 y `main` local está 110 commits detrás. |
| Integración | `opencode-v2-integracion` está en `c5df736` con consentimiento Android sin commit. `opencode-v2-ui-espacios-eliminar-cuenta` está en `dbb5c76`: tres commits adicionales de Espacios, eliminación y botones. |
| Ruta hacia RC0 | La comparación `origin/DEV...dbb5c76` dio 1/28 commits; `git merge-tree` devolvió 45 conflictos, incluidos reglas, Auth, navegación y Espacios. Partir de `origin/DEV` en una rama aislada y trasladar cambios por bloques revisados. No reaplicar el historial completo del PR #39. Revisar la integración del consentimiento por separado. |
| Datos legados | Contrastar el supuesto de re-registro de la [ADR-0012](../adr/0012-resto-usuarios-reregistro-sin-migracion-automatica.md) con el alcance actual. Verificar primero en solo lectura y con autorización. Preservar identidades, historial y saldos; no migrar, mezclar ni borrar datos silenciosamente. |
| Expo / EAS | `com.easyexpenses.app`, Expo SDK 57 y versión visible `1.0.0` en `app.config.ts`. `eas.json` usa versionado remoto, APK interno `preview` y `autoIncrement` en producción. Antes del AAB: fijar versión comercial, validar `versionCode`, firma, huella OAuth y entorno. |
| Permisos | La introspección de Expo en ambas ramas no encontró SMS ni componentes de escucha de notificaciones bancarias. Aparecen `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE` en la introspección de la rama UI: comprobar si sobreviven a la fusión de manifiestos y justificar o excluir los innecesarios. La introspección no sustituye la inspección del AAB firmado. |
| Firebase | `firebase.json` referencia reglas, índices, Functions y emuladores. `.firebaserc` identifica staging y producción; `eas.json` no fija explícitamente qué proyecto Firebase consumirá cada perfil. Confirmar destino de QA antes de iniciar pruebas y comprobar despliegue y compatibilidad antes de publicar. |
| Play Console | No hay cuenta. Registro y verificación pendientes; pago único de USD 25 sin autorizar. Puede avanzar el QA local y la documentación. Si la cuenta es personal nueva, [Google exige](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es) al menos 12 testers inscritos de forma continua durante 14 días en una prueba cerrada antes de solicitar acceso a producción. Preparar convocatoria desde ahora; el plazo no empieza con el registro ni con la prueba interna. |

**Línea base local (`dbb5c76`, Windows):** TypeScript y ESLint aprobados. Jest ejecutó **184 suites y 1.415 pruebas, todas aprobadas**, con la configuración local para worktrees de Windows. Jest avisó que el proceso seguía abierto un segundo después de terminar las pruebas; revisar con `--detectOpenHandles` en RC0 si se repite. En sesión 01 no se ejecutaron las suites del emulador Firebase ni se generó un binario Android.

### Convocatoria para la prueba cerrada

> Buscamos testers de Android para Easy Expenses v2. Probemos con datos ficticios el registro, los movimientos manuales y un Hogar compartido. Si aplica el requisito de Play, mantén tu inscripción al menos 14 días seguidos. Avísanos qué intentaste hacer, en qué dispositivo y qué ocurrió. Compartiremos el enlace cuando la prueba cerrada esté habilitada.

Invitar a más de 12 personas para absorber bajas; mantener un recuento de inscritos y recoger feedback. La convocatoria está preparada; la distribución y fecha quedan pendientes de la cuenta.

### Orden propuesto para RC0

1. Inventariar qué cambios conserva el squash de `DEV` frente a la historia local previa a `37a0dcb`. Mantener en la base las correcciones ya integradas de Reportes, Configuración, bootstrap Personal y reloj de `BillsListV2`.
2. Trasladar invitaciones, miembros y navegación de Espacios (`2a3bce9`, `e11eb94`, `e71fc13`); revisar junto con ese bloque el refinamiento visual `2ff582c`.
3. Trasladar unicidad de cuotas y pagos (`2a24e8f`) y eliminación de cuenta (`c5df736`). Validar reglas, Functions y clientes en el emulador antes de mezclarlos con los refinamientos de interfaz.
4. Integrar `412be8f`, `cbc6235` y `dbb5c76`, y después los cambios locales de consentimiento. Revisar la coincidencia en autenticación, layout y sus pruebas. Los documentos de alertas bancarias que están junto al consentimiento no forman parte del traslado.

## Sesión 02 · Integración de RC0

`release/v2-rc0` parte de `origin/DEV` (`7b08e51`). Se trasladaron los cambios desde `6c2fffa` y los posteriores a `1b19a6d` hasta `dbb5c76`, sin repetir la corrección de reloj ya incluida en el squash. Antes de aplicar el consentimiento y esta documentación, el árbol resultante coincidió con `dbb5c76`. La rama se prepara para QA; la etiqueta de RC0 no implica certificación de producción.

La revisión identificó que Google podía iniciar sesión antes de verificar la disponibilidad de la política de privacidad. La prueba reprodujo la llamada prematura; ahora el flujo comprueba la política antes de iniciar Google, igual que el alta por correo. Las 24 pruebas de `AuthProvider`, TypeScript, ESLint y la exportación Android con configuración de emulador pasaron.

Firebase local: 29 pruebas de Functions de Hogar en `demo-easy-expenses-household`, 16 de eliminación y consentimiento en `demo-easy-expenses-privacy-http`, y 214 de reglas (3 suites). Cada grupo de Functions se ejecutó con su proyecto de prueba explícito, `GCLOUD_PROJECT` alineado y la URL local de Functions; ejecutarlos todos bajo un solo proyecto produjo discrepancias de fixtures y rutas de callables.

Jest aprobó **1.425 pruebas en 185 suites** con `--detectOpenHandles` y cerró sin reportar recursos abiertos. En el primer intento, una prueba de `useActiveSpace` dejó un temporizador de React Query vivo; ahora desmonta el componente y limpia su cliente, incluso si falla una aserción.

APK de QA compilado con `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a`: `com.easyexpenses.app`, Android mínimo API 24, objetivo API 36, versión visible `1.0.0`, `versionCode` 1. Firma de depuración válida; SHA-256 `C07113AE3B725F62D303BC630B9182E2449A2A8140984FB6F5123C1A58672E05`. El bundle apunta al emulador Firebase (`demo-easy-expenses-rc0`, `10.0.2.2`). El manifiesto efectivo no contiene permisos SMS ni lector de notificaciones. Incluye `POST_NOTIFICATIONS` para avisos propios; revisar `SYSTEM_ALERT_WINDOW` y permisos de almacenamiento hasta API 32 antes del AAB. No se instaló este APK ni se certificó un AAB de distribución.

**Pendientes para certificar eliminación (sesión 07):** ofrecer la cancelación o solicitud de eliminación a quien queda en recuperación de consentimiento; confirmar el comportamiento de Google Sign-In en la página externa con una identidad que nunca se registró; medir y hacer reanudable el recorrido de Hogares a escala si alcanza el límite del trabajador. No se ha certificado la eliminación en producción.

## Sesiones y criterios de salida

14 sesiones de 90–150 minutos (21–35 horas), más 3 de contingencia. Las esperas de Google Play se miden aparte.

- [x] **01 · Inventario:** ramas, alcance, configuración Android, bloqueos y ruta hacia RC0 documentados.
- [x] **02 · RC0:** integrar Hogar, pagos, eliminación, Espacios y consentimiento. Repetir Jest, reglas, Functions, TypeScript y ESLint; producir build Android QA con entorno explícito.
- [ ] **03 · Afinación visual:** revisar Midnight Emerald, accesibilidad y estados. Mostrar cambios relevantes en Chrome con datos ficticios antes de implementarlos.
- [ ] **04 · Personal:** certificar registro, consentimiento, cuentas, movimientos, planificación y reportes.
- [ ] **05 · Hogar:** probar con dos usuarios roles, invitaciones, pagos, salida y separación de espacios.
- [ ] **06 · Integridad financiera:** conciliar saldos y reportes con ediciones, recurrencias, concurrencia y fin de mes.
- [ ] **07 · Seguridad y datos:** validar reglas, aislamiento, eliminación reanudable y desidentificación. Auditar compatibilidad legada y preparar recuperación.
- [ ] **08 · Resiliencia:** medir arranque y grandes listados; probar red inestable, recuperación de sesión, escalado de texto y pantallas pequeñas.
- [ ] **09 · RC1:** certificar instalación limpia y actualización en Android mínimo, emulador y S23; documentar cobertura por dispositivo.
- [ ] **10 · Privacidad y tienda:** completar contacto, política pública, solicitud externa de eliminación, retención, seguridad de datos, declaración financiera y acceso de revisores. Ver [privacidad y tiendas](2026-12-05-privacidad-y-tiendas.md).
- [ ] **11 · AAB y ficha:** generar artefacto firmado, inspeccionar permisos efectivos y verificar firma, versión, API objetivo y ficha de tienda.
- [ ] **12 · Beta:** distribuir con autorización, certificar inicio de sesión con firma de Play y atender el informe previo al lanzamiento. Completar prueba cerrada si aplica.
- [ ] **13 · Publicación:** con autorización explícita y respaldo, validar compatibilidad y desplegar reglas → Functions → cliente. Confirmar disponibilidad pública tras revisión de Play.
- [ ] **14 · Estabilización:** vigilar Android Vitals, ANR, autenticación, Firebase y comentarios durante las primeras 24–72 horas.

**Criterio de publicación:** cero defectos críticos o graves y cero discrepancias financieras conocidas; pruebas y recorridos críticos aprobados sobre la candidata, declaraciones completas y recuperación preparada. Cada instalación en S23 requiere un `SI` vigente para esa variante. Commits, integraciones, despliegues y publicaciones requieren autorización.
