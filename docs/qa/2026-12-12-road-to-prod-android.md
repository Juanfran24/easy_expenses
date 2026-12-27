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

### 03 · Afinación visual y accesibilidad — cerrada

El [plan de afinación](../superpowers/plans/2026-12-12-afinacion-android.md) registra la revisión de contraste, controles y estados. Se corrigieron dos etiquetas de accesibilidad sin cambiar la composición visual: el selector anuncia «solo lectura» al viewer y el panel ofrece un único cierre accesible cuando se puede descartar, ninguno cuando está bloqueado.

- Jest 29 con `NODE_ENV=test`, patrones separados para dominio y componentes y `--detectOpenHandles`: 1.431 pruebas en 185 suites. TypeScript y ESLint sin errores. La ejecución previa vía API sin ese entorno falló en 10 suites por vistas nativas de Animated.
- AVD efímero Pixel 4a, Android 15 x86_64, 440 dpi, 880 y 1073 px de ancho (≈320 y 390 dp), fuente al 100 y 150 %. Montaje local de `SpaceSwitcher` (variante `home`), `BottomSheet` y `KeyboardForm` con espacios ficticios y campo de prueba. En las cuatro combinaciones, UI Automator comprobó Personal → Hogar de lectura, etiqueta completa, cierre único con título, cierre accionable sin título y ausencia de cierre bloqueado. Con teclado abierto se localizaron los nueve dígitos, el mensaje y Guardar. Captura a 320 dp y 150 %: los tres visibles.
- Con TalkBack 15 activo se observó el foco en el botón de cierre y en el campo. El montaje no certifica el APK de RC0 ni el S23.

#### Aplicación integrada · seguimiento de la sesión 03

AVD Android 15 x86_64 efímero, 440 dpi. Entrada real `index.js` con los cambios locales, sobre base nativa de QA con HTTP habilitado solo para emuladores. Firebase `demo-easy-expenses-rc0` por `adb reverse` en 9099, 8080 y 5001. El primer intento sin ruta a `10.0.2.2` mostró «Sin conexión»; tras regenerar el bundle con `--reset-cache` y comprobar `127.0.0.1`, se inició sesión por correo. No es una compilación de distribución.

- **Nuevo gasto: 8/8** (Personal y Hogar propietario × 320 y 390 dp × fuente 100 y 150 %). Con teclado abierto se comprobó el error de monto cero y después `$ 123.456.789`, con «Registrar gasto» en ambos estados. También se observaron errores de cuenta y categoría en Personal. No se guardaron movimientos. Al reiniciar se volvió a Personal; se seleccionó y comprobó el Hogar antes de cada caso válido.
- Personal → Hogar viewer → Hogar propietario: etiqueta completa con «solo lectura» y sin acción de registrar gasto en viewer; al pasar a propietario desapareció el sufijo y volvió la acción. Se comprobaron los estados finales, no cada fotograma de carga. Con TalkBack activo se observó el foco en los selectores de Personal y viewer, y un único «Cerrar» en el árbol del panel.
- La evidencia de Nuevo gasto cubre el formulario y la validación de monto cero. Los demás formularios y la persistencia financiera corresponden a los recorridos funcionales siguientes.

#### Barra inferior · Historial

Se reprodujo el recorte de Movimientos y Reportes a 320 dp y 150 %. Tras comparar «Movs.» e «Historial» en Chrome se aprobó Historial para todos los tamaños. Se conserva «Movimientos» como ruta, título de pantalla y nombre accesible. Historial y Reportes reciben más ancho sin reducir la fuente.

Android 15, 440 dpi, Firebase local: **4/4** (320 y 390 dp × 100 y 150 %). Se inspeccionaron capturas con las cuatro etiquetas completas. UI Automator verificó Inicio → Historial → Inicio, selección, destino y nombre accesible. A 320 dp y 150 % el primer importe puede quedar parcialmente bajo la barra al entrar; se comprobó que se ve completo al desplazar la lista y que se alcanza el último movimiento. Revisión independiente de archivos y captura sin bloqueantes; el revisor no tuvo acceso al diff de Git. La inspección del árbol no acredita la locución de TalkBack.

**Cierre:** 1.432 pruebas Jest en 185 suites, TypeScript y ESLint sin errores. La locución de los cinco casos con TalkBack queda trasladada a la certificación Android previa a publicar. La sesión 04 puede comenzar con el recorrido Personal.

### 04 · Personal — recorrido base completado

Se usó Android 15 x86_64, Firebase `demo-easy-expenses-rc0` y una política ficticia servida por HTTP en loopback. Las operaciones se realizaron desde la app con un usuario nuevo. Se verificaron los registros en Firestore local.

| Recorrido | Evidencia |
| --- | --- |
| Registro y consentimiento | El botón de alta no se habilitó hasta aceptar el aviso. Se comprobó el consentimiento `v1` con el correo aún sin verificar. El emulador generó un código `VERIFY_EMAIL`; se aplicó ese código en Firebase local y al iniciar sesión se creó un único Personal con «Sin asignar» y saldo cero. No se probó entrega de correo real ni Google. |
| Saldo inicial | Defecto reproducido: tocar a la izquierda del cero y escribir `100000` insertaba los dígitos delante del cero y mostraba `1.000.000` antes de guardar. `AmountField` solicita seleccionar el cero al enfocar la variante `hero`. En Android, tras recompilar, el mismo gesto guardó `100000` COP; otra cuenta creada sin editar el importe conservó `0`. La cuenta de la primera prueba se conservó como evidencia. |
| Movimientos | Ingreso de 25.000 COP, gasto de 5.000 COP y transferencia de 2.000 COP de CajaQA a «Sin asignar». Tras la transferencia se vieron 1.018.000 y 2.000 COP en esas cuentas, con el total de 1.020.000 COP intacto. |
| Planificación | Presupuesto mensual de 20.000 COP con 5.000 gastados, 15.000 restantes y avance del 25 %. Meta de 50.000: aporte manual de 4.000, faltante de 46.000 y saldo de cuentas intacto. Obligación de 3.000: no contó como gasto pendiente; «Marcar pagado» creó un único gasto confirmado de 3.000 en «Sin asignar». |
| Reportes y conciliación | Tras pagar la obligación: 25.000 de ingresos, 8.000 de gastos y neto de 17.000 COP. Inicio mostró saldo de 1.117.000 COP, igual a los 1.100.000 de saldos iniciales guardados más el neto; la transferencia no alteró el total ni el reporte. |

Jest: 1.435 pruebas en 185 suites; TypeScript y ESLint sin errores. La revisión independiente no encontró bloqueantes Android; señaló que iOS Fabric puede no seleccionar el cero por toque directo. Queda como caso de verificación para iOS, sin certificar esa plataforma. Datos legados, concurrencia, recurrencias, fin de mes y credenciales productivas se verifican en sus sesiones correspondientes.

### 05 · Hogar — recorrido base completado

Android 15 x86_64, APK de QA de la sesión 04, `demo-easy-expenses-rc0` y dos cuentas de correo ficticias verificadas en Firebase Auth local. Los dos recorridos de UI se hicieron sucesivamente sobre el mismo emulador; el propietario también usó una sesión autenticada de Functions mientras el invitado seguía en Android.

| Recorrido | Evidencia |
| --- | --- |
| Creación, invitación y rol | El propietario creó el Hogar y emitió un código Lector desde Android. El invitado aceptó sin cambiar de Personal hasta seleccionarlo explícitamente. El selector anunció «solo lectura» y no ofreció registrar gastos. El mismo invitado pudo reintentar el canje sin crear otra membresía; una identidad distinta no pudo reutilizarlo. |
| Cambio de rol | El propietario promovió al invitado a Editor mediante el callable local. Android reflejó el cambio y habilitó registrar gastos sin reiniciar ni volver a elegir el Hogar. |
| Pagos y separación | El editor creó una cuenta con 40.000 COP, registró un gasto de 5.000 y pagó una obligación de 7.000. El propietario leyó dos gastos confirmados en Firestore. Ambos vieron 28.000 COP de saldo y el propietario vio 12.000 COP de gastos en Reportes; Personal del invitado conservó 0 COP y ningún movimiento. El invitado tampoco pudo consultar el índice Personal del propietario. |
| Salida y revocación | El invitado salió desde Android con Hogar activo. El detalle mostró «Este Hogar no está disponible» hasta volver; el selector excluyó el Hogar y el espacio activo regresó a Personal. Firestore denegó el acceso al invitado; el propietario conservó el saldo y los dos movimientos. Functions rechazó el código usado al intentar reincorporarse y también una invitación nueva revocada antes de aceptarla. |

En `demo-easy-expenses-household`, **29 pruebas de Functions aprobadas, sin omisiones**. Cubren transferencia de propiedad, caducidad, cambios de rol, pagos concurrentes y reintentos, entre otros casos. El recorrido Android no certifica dos dispositivos físicos ni una distribución Play.

Jest dirigido: **36/36 en cuatro suites**. La primera ejecución agotó el límite de 5 s en el caso de pérdida de referencia de `useActiveHouseholdAccess`; pasó al repetirlo solo (5/5) y al repetir las cuatro suites sin el emulador, sin cambios de código.

### 06 · Integridad financiera — 13 de diciembre

APK Android 15 x86_64 de QA de la sesión 04 (`personal-fixed86.apk`), cuenta ficticia y Firebase local. El recorrido de integración ejecutó los repositorios y selectores de la app con el SDK Firebase autenticado en `demo-easy-expenses-rc0`. Android abrió ese mismo espacio Personal en `America/Bogota`; el AVD estaba en GMT.

| Escenario | Resultado observado |
| --- | --- |
| Corte y transferencia | `2026-12-01T04:59:59.999Z` perteneció a noviembre y `2026-12-01T05:00:00.000Z` a diciembre. Caja: 107.000 COP; Ahorro: 44.000; total: 151.000. La transferencia de 10.000 cambió ambas cuentas sin entrar en ingresos, gastos ni saldo total. |
| Edición de monto, cuenta y mes | Cambiar el gasto de 8.000 en Caja (noviembre) a 12.000 en Ahorro (diciembre) dejó Caja en 115.000 COP, Ahorro en 32.000 y total en 147.000. Reportes: noviembre 25.000 de ingresos y 0 de gastos; diciembre 4.000 de ingresos y 12.000 de gastos. Android mostró los mismos importes y permitió seleccionar noviembre en la gráfica. |
| Recurrencias pendientes | Una regla del día 31 generó una ocurrencia por fecha: 31/oct, 30/nov, 31/dic, 31/ene y 28/feb. Dos materializaciones concurrentes conservaron las cinco sin duplicados. La segunda recibió `permission-denied` al intentar sobrescribir IDs ya creados; el flujo de arranque registra ese rechazo. Las pendientes no variaron saldos ni reportes. |
| Confirmación concurrente y deshacer | Dos confirmaciones de 6.000 COP produjeron un único gasto publicado; Firestore rechazó el segundo batch. Diciembre quedó en 18.000 de gastos y el saldo en 141.000. Deshacer dejó la ocurrencia pendiente, mantuvo el gasto anulado en Historial y restauró el saldo a 147.000 y los gastos de diciembre a 12.000. |
| Edición desde Android | En Historial se editó el gasto de Ahorro de 12.000 a 9.000 COP. Firestore confirmó un único gasto publicado de 9.000 con la misma fecha y hora. Inicio, Cuentas, Historial y Reportes actualizaron: Caja 115.000, Ahorro 35.000, total 150.000, diciembre 4.000 de ingresos y 9.000 de gastos. |

**Regresión detectada y corregida:** tras guardar 9.000 COP, el detalle montado seguía en 12.000. Ahora consulta el movimiento por ID con React Query, con clave por usuario y espacio dentro del prefijo de movimientos, y el guardado espera su actualización antes de volver. La prueba de regresión falló con 12.000 antes del cambio y comprueba que el importe visible, Editar y Duplicar usan 9.000 sin remontar el detalle.

La revisión encontró que cambiar de espacio con una edición pendiente podía refrescar el espacio nuevo. La mutación devuelve el espacio donde hizo la escritura y refresca sus consultas. La prueba mantiene pendiente el guardado en A, cambia a B y comprueba que solo se invalida A. La prueba del detalle también ejecuta la mutación real de React Query con el repositorio simulado.

**Repetición en Android:** APK local `ee06-detail-final.apk` (SHA-256 `04D5024F1A639548330795C43BA961C2FD26C72A1EC64951BA8D5BE98D6D9241`) en Android 15 x86_64. Secuencia: abrir detalle con 12.000 → editar y guardar 9.000 → leer 9.000 inmediatamente en el detalle → abrir Editar y Duplicar desde ese detalle, ambos con 9.000. El duplicado quedó como borrador; Firestore conservó un único gasto publicado en la misma fecha y hora, e Inicio y Reportes siguieron conciliando con 150.000 de saldo y 9.000 de gastos en diciembre.

**Jest dirigido:** 301/301 en 25 suites al repetir con los emuladores detenidos y sin cambios de código. Con el AVD activo, `ReportsV2` falló en tres casos (timeout de la primera denegación y dos aserciones al cambiar de espacio); también se reprodujo con esa suite aislada mientras seguía el AVD. El reintento sin el AVD pasó los tres casos.

**Verificación tras la corrección:** TypeScript y ESLint aprobados. Una corrida anterior agotó los 5 s del caso del pie fijo en `CreateTransactionV2`; otra imprimió todos los resultados, pero agotó el tiempo de salida. Tras limpiar la caché en las pruebas del detalle, la repetición completa terminó con código 0: **1.439/1.439 en 185 suites**, sin avisos de manejadores abiertos, con límite de 20 s por prueba. La suite de detalle también pasó 16/16 por separado.

**Functions de Hogar:** 9/9, sin omisiones, en `demo-easy-expenses-household`. Dos pagos simultáneos dejaron un único gasto; deshacer y reintentar la solicitud inicial no volvió a pagar. También pasaron las reservas concurrentes por ciclo, reanclaje y vencimientos.

### 07 · Seguridad y datos

La validación local de compatibilidad y eliminación usa identidades ficticias y emuladores. El inventario de producción se verificó por separado.

| Comprobación local | Resultado |
| --- | --- |
| Reglas de Firestore | **214/214**, 3 suites. Cubren aislamiento por usuario y espacio, cambio de rol, retiro de acceso en la sesión existente y bloqueo de escrituras cuando se acepta una eliminación. |
| Compatibilidad y recuperación del marcador | **28/28**, 6 suites. La previsualización no escribe; los ensayos de migración son aditivos e idempotentes, conservan los documentos raíz y concilian saldos y pagos. El ensayo de rollback cambia el marcador sin borrar los datos. |
| Eliminación y consentimiento | **16/16** en Functions, sin omisiones. La reanudación tras un fallo antes de eliminar Auth conserva importes de Hogar y datos ajenos; la transferencia concurrente se aplica una vez; el comprobante funciona sin sesión y el consentimiento no reaparece después de eliminar la cuenta. |
| Exportación de respaldo v1 | El JSON acotado incluyó solo un movimiento, un pago y una categoría del UID ficticio indicado. En PowerShell, `npm run migration:export-backup -- --uid=…` absorbió el argumento y generó un archivo global del emulador. Se verificó el alcance con `node node_modules/tsx/dist/cli.mjs scripts/migration/exportBackup.ts '--uid=…'`, comprobando el UID del encabezado y de cada documento. |
| Restauración de respaldo v1 | Se importaron los tres documentos en un proyecto demo vacío y se compararon íntegros con el JSON: mismos IDs, UID, fechas, importes y estado de pago. Ensayo de Firestore v1; no incluye restauración de Auth, v2 ni Hogar. |
| Arranque Android con legado | Con Android 15 x86_64 y el APK `ee06-detail-final.apk`, el UID sin marcador conservó sus tres documentos v1 y abrió un Personal a 0 COP, sin flag nuevo y sin copiar su historial. El UID con `schemaVersion: 1` vio el aviso de versión anterior y no creó Personal. |
| Eliminación Android desde el aviso v1 | La previsualización mostró tres registros v1 y ningún Personal. Tras confirmar y reautenticar, el trabajador eliminó la identidad y los tres registros propios. El legado y el espacio del otro UID, y la categoría sin UID, permanecieron intactos. El callable sin sesión devolvió solo `completed` para el comprobante emitido. |

Jest dirigido de arranque, eliminación, consentimiento y legado: **110/110 en 14 suites**. La primera ejecución imprimió los resultados, pero el proceso agotó el plazo de salida. La repetición con los emuladores detenidos terminó con código 0, sin avisos de manejadores abiertos.

En el primer arranque de una instancia del AVD Android se observó un ANR de despacho de entrada por falta de ventana enfocada; el relanzamiento permitió completar el recorrido. Añadir este caso a las mediciones de arranque de la sesión 08.

**Hallazgos aún abiertos para certificar eliminación.** La pantalla de recuperación de consentimiento en `src/layout/index.tsx` ofrece reintentar y cerrar sesión, pero no iniciar el borrado desde ahí. La página externa llama `signInWithPopup` antes de verificar el historial de la identidad; [Firebase documenta que el primer acceso puede crear un usuario](https://firebase.google.com/docs/auth/web/google-signin#next_steps). No se probó Google OAuth real. El trabajador reanuda las etapas de eliminación, pero el recorrido de desidentificación empieza consultando todos los Hogares y no guarda un cursor por Hogar; las pruebas locales no acreditan que complete con el volumen de producción.

#### Auditoría legada de producción · 13 de diciembre (Colombia)

Lectura autorizada de `easy-expenses-api`: Firestore al `2026-12-14T04:53:59.406Z`, con campos acotados para cruzar propiedad, acceso y migración; el conjunto de UID de Firebase Auth coincidió antes y después. Solo se registraron agregados. Sin exportación de documentos ni escrituras en producción.

| Comprobación | Resultado |
| --- | --- |
| Inventario v1 y Auth | 26 cuentas en Auth; 15 con documentos v1, de las cuales 14 tienen movimientos o pagos. Las tres colecciones raíz contienen **68 movimientos, 21 pagos y 10 categorías**. Todos tienen un UID presente en Auth. |
| Marcadores y Personal | Entre las 15 cuentas con legado: **11 sin marcador ni Personal**, **1 sin marcador con Personal** y **3 con marcador v2 y Personal**. De estas últimas, 2 tienen movimientos o pagos v1. No hay marcadores v1, inválidos o sin cuenta en Auth. |
| Espacios y acceso | 6 Personales y 0 Hogares. Las 6 membresías concuerdan con sus `spaceRefs` y propietarios; no se hallaron Personales múltiples, referencias huérfanas ni diferencias de rol. La ausencia de Hogares no certifica la desidentificación a escala. |
| Trazabilidad v1 → v2 | Solo **4 de 68 movimientos** tienen un `legacyId` válido en v2, todos de una misma cuenta; coinciden en propietario, importe, fecha y tipo. No se hallaron pagos v1 enlazados con obligaciones u ocurrencias v2. Las 6 categorías v2 con `legacyId` tienen el patrón sintético `default-…`; ninguna enlaza con una de las 10 categorías raíz. El inventario no concilia saldos totales ni identifica copias sin `legacyId`. |

**Impacto del corte:** las 12 cuentas sin marcador tienen movimientos o pagos v1. Con la candidata actual, 11 prepararían un Personal nuevo y 1 usaría el existente; en ninguno de esos recorridos se carga automáticamente el historial v1. Un marcador v2 tampoco certifica una migración completa.

**Cierre de la sesión 07 · 14 de diciembre:** el responsable del producto indica que v1 se usó para pruebas y que v2 será el primer lanzamiento para usuarios reales. No se requiere recuperar el historial de su cuenta de prueba para cerrar esta sesión. La auditoría agregada no verificó qué UID le pertenece ni si las demás cuentas con legado eran de prueba; no se eliminó ninguna cuenta ni se cambió ningún marcador. Antes del corte, confirmar si hay cuentas ajenas a las pruebas que necesiten acceso a su historial con la misma identidad. Los hallazgos de eliminación pasan a la sesión 10 como pendientes previos a publicación.

**Procedimiento de recuperación previo a publicación**

1. **Inventario de solo lectura autorizado.** Identificar por UID el marcador de versión, los documentos v1, los Personales históricos y las membresías de Hogar. Contrastar `members` con `spaceRefs`. Separar huérfanos, discrepancias de propietario, Personales múltiples y registros que no se puedan atribuir. No inferir identidad por correo ni pedir un registro nuevo como forma de recuperar historial.
2. **Respaldo y ensayo aislado.** Antes de cualquier cambio real, registrar proyecto, hora, versión de reglas/Functions/cliente y alcance del respaldo. El JSON de `migration:export-backup` solo cubre transacciones, pagos y categorías v1; `--uid` acota el archivo, pero el script lee las tres colecciones completas antes de filtrar. Verificar por separado la cobertura de Auth, Personal, Hogar, marcadores de versión y solicitudes de eliminación. Conservar los archivos fuera de Git, con acceso, retención y vencimiento aprobados. Ensayar en destino aislado antes de autorizar una restauración efectiva.
3. **Contención y reconciliación.** Si difieren identidades, importes o permisos, detener la distribución y congelar nuevas escrituras solo con autorización. Guardar evidencia y conciliar por UID, espacio, documentos, totales y estado de pago. Cambiar un marcador a `schemaVersion: 1` bloquea la preparación de Personal en esta candidata; no restaura datos ni vuelve a abrir pantallas v1. No usar ese flag como sustituto de una restauración.
4. **Eliminaciones y reapertura.** Antes de reabrir acceso al resultado restaurado, reconciliar las solicitudes de eliminación posteriores a la copia; mantener el bloqueo de escrituras y aplicar las eliminaciones pendientes según su estado. No reactivar identidades eliminadas. Confirmar que Hogar conserva importes e historial compartido, que el acceso ajeno sigue denegado y que los datos en revisión no se atribuyen ni se borran por inferencia.

### 08 · Resiliencia Android

Android 15 x86_64 en AVD Pixel 4a, con el APK QA `ee06-detail-final.apk` y Firebase local. Datos ficticios; sin cobertura del S23 ni de iOS.

| Comprobación | Evidencia |
| --- | --- |
| Arranque en frío | Cinco lanzamientos del APK recién instalado, el primero y cuatro con `am force-stop`: **9,32 / 6,85 / 6,74 / 7,34 / 10,35 s** de `TotalTime` (`am start -W`). La actividad obtuvo foco en los cinco. En una segunda instancia, el mismo APK reinstalado abrió en **5,82 s**; tres lanzamientos posteriores con interacción temprana dibujaron en **4,06 / 3,17 / 3,40 s** (`Displayed` en logcat) y también obtuvieron foco. Android no registró ANR en las dos instancias, así que el caso de la sesión 07 sigue sin causa confirmada. Los tiempos miden el primer dibujo, no cuándo termina de cargar Inicio. |
| Paginación con volumen | Con las reglas del emulador, el repositorio real recorrió **1.205 movimientos en 61 páginas** de hasta 20, tanto ascendente como descendente. Se compararon los IDs contra el listado completo: sin omisiones ni duplicados. El conjunto incluye 1.200 gastos de prueba por 120.000 COP en total. Android mostró la primera página y permitió buscar por nota, solicitar más filas y abrir `Resiliencia 1171`, de la segunda página. |
| Pantalla pequeña y texto ampliado | **320 dp y texto al 150 %** (720 px a 360 dpi). Inicio mostró el saldo conciliado de **27.000 COP** y desde allí se abrió **Nuevo gasto**, con el monto y la acción de registro visibles. En Historial, el botón flotante **Registrar** se superpone a la primera fila: tapa parte del título y del importe, y un toque en el centro abrió el menú de registro. Al desplazar la fila por encima del botón se pudo abrir el detalle y leer el gasto de **100 COP**. Evidencia local: `ee08-small-form.png`, `ee08-small-history.png` y `ee08-small-detail.png`. |
| Desconexión y recuperación | Al retirar los túneles de Firebase local y reiniciar el proceso, la sesión persistió y Android mostró el error de preparación del espacio. A 320 dp/150 %, **Reintentar** quedó inicialmente recortado; **Eliminar cuenta** y **Cerrar sesión** sí eran visibles. Tras restaurar los túneles, desplazar y tocar **Reintentar**, la misma sesión volvió a Inicio con **27.000 COP**, sin pedir credenciales. Evidencia local: `ee08-network-small.png`. |
| Red lenta | Con un proxy local que añadió aproximadamente **900 ms por solicitud HTTP**, la misma sesión abrió Inicio y volvió a mostrar **27.000 COP**. Se observó el saldo unos **40 s** después de que `am start -W` terminara (incluye el muestreo de UIAutomator). Historial mostró las primeras filas con esa misma latencia. |

Jest dirigido a arranque, sesión, Historial y su repositorio: **99/99 pruebas en 5 suites**, código 0 en la ejecución final mediante la CLI de Jest. Las dos ejecuciones anteriores imprimieron el mismo resultado, pero agotaron el plazo de salida del proceso. Al finalizar se verificaron los **1.205 movimientos** de QA y se detuvieron los servicios locales.

**Hallazgos para RC1:** corregir la superposición de **Registrar** y hacer visible **Reintentar** a 320 dp/150 %. Al comparar la misma fila y su detalle también se observó una diferencia de visualización horaria: **2:59 a. m.** en Historial y **7:59 a. m.** en Detalle. Historial usa la zona del espacio (`America/Bogota` en QA); Detalle usa la zona del dispositivo. El movimiento y su importe son los mismos. Retomar el arranque en el artefacto de distribución, con trazas si reaparece el ANR.

### 09 · RC1 — candidata de QA en emuladores

Se aplicó el [diseño aprobado en Chrome](../superpowers/specs/2026-12-14-rc1-resiliencia-design.md). El APK local de QA `ee09-final-qa-x86_64.apk` reutiliza la base nativa x86_64 de RC0 con el bundle actualizado, firma de depuración y Firebase local. SHA-256 `2482E53BE96E3C7C6B69CC5806714CB791EBBB0A46B8991FC1E759542B2DD010`; artefacto y capturas en `.superpowers/sdd/2026-12-14-rc1-resiliencia/`.

| Entorno | Resultado |
| --- | --- |
| Android 15 (API 35), x86_64 | Instalación limpia y actualización sobre un APK QA compatibles. La actualización conservó la sesión y el saldo de **24.900 COP**. Sin ANR registrado durante el ensayo. |
| Android 7.0 (API 24), x86_64 | Instalación limpia, inicio de sesión, Historial y Detalle verificados. `dumpsys activity lastanr` no está disponible en esta versión; no se certificó con ese comando. |
| Galaxy S23 (Android 17 / API 37), ARM64 | Instalación limpia autorizada de **Easy Expenses RC1 QA** (`com.easyexpenses.app.rc1qa`) junto a la app normal. Inicio mostró **24.900 COP**; Historial y Detalle coincidieron en **11:59 p. m.** y el gasto de **100 COP** conservó su instante en Firestore. Con Firebase desconectado se vio **Reintentar** sin desplazar; al tocarlo después de reconectar, se recuperó la sesión y el saldo. Dos primeros dibujos en frío: **2,35 s** y **1,28 s**; sin entradas ANR en `exit-info` del paquete de QA. La ruta del APK normal coincidió antes y después. |
| 320 dp y texto al 150 % | En ambos AVD, **Registrar** quedó por encima de las pestañas, su toque abrió el menú y se pudo desplazar la lista y abrir el movimiento. El detalle mostró **3/12/2026, 11:59 p. m.** en `America/Bogota`, igual que Historial. Firestore conservó un solo gasto de **100 COP** con el instante original `2026-12-04T04:59:00Z`. |
| Desconexión en API 35 | **Reintentar** quedó visible antes de desplazar. Al restaurar la red y tocarlo, la misma sesión recuperó el saldo de **24.900 COP** sin pedir credenciales. |
| Comprobaciones de código | TypeScript y ESLint sin errores; Jest **1.443/1.443 en 185 suites**, con `--forceExit` para cerrar el proceso tras imprimir los resultados. Una ejecución anterior se quedó abierta tras reportar todos los casos aprobados. |

La variante del S23 fue `ee09-s23-rc1qa-arm64.apk`, SHA-256 `D7384065B5EB6569B62452F4B9346674C4389E9D5D37FFF9C8B8BE9EC58E8AAC`, con el mismo bundle de QA usado en emuladores. En el S23 se mantuvieron el tamaño y texto habituales (**360 dp, 100 %**); las pruebas a 320 dp/150 % corresponden a los AVD. Queda por repetir el arranque en el artefacto de distribución. El ensayo de actualización fue entre APK de QA, no desde una versión distribuida por Play.

**TalkBack en S23, escucha directa con idioma del sistema en inglés:** el selector anunció «Espacio activo: Personal», con estado e instrucciones en inglés; en «Cambiar de espacio» se oyó «Cerrar» una vez. Después de seleccionar el Hogar ficticio como lector, el usuario oyó «solo lectura» al volver a enfocar el selector; el árbol mostró «Espacio activo: Hogar QA, solo lectura». Al volver a Personal no se oyó el nombre del Hogar anterior. La segunda pestaña, «Historial» en pantalla, anunció «Movimientos» y abrió la lista de movimientos. En «Unirme a un Hogar» no se oyó «Cerrar» mientras esperaba la respuesta de QA simulada; el botón volvió a aparecer habilitado en el árbol tras el error. Se retiraron los túneles de QA.

El panel sin título no se encontró en los recorridos de esta APK: el caso está cubierto por la prueba de componente (un «Cerrar» accesible) y queda sin escucha directa. La ejecución enfocada de `BottomSheet`, `SpaceSwitcher` y navegación pasó **24 pruebas en 3 suites** con la configuración de componentes del repositorio.

### 10 · Privacidad y eliminación — abierta

- Android ofrece **Eliminar cuenta** desde la recuperación del consentimiento para la identidad autenticada, sin abrir Personal. En un AVD Android 15 (APK QA x86_64, SHA-256 `38EF28174539D2BEC1DF527FD8F663A7C192D774061E1B7E17AB77C958624F54`) se simuló un fallo al guardar el consentimiento durante el alta por correo. Se abrió la vista previa, se canceló para regresar a recuperación y se volvió a abrir. Tras reautenticar con el correo aún sin verificar, quedó visible el comprobante; la consulta anónima devolvió `completed` y Auth local confirmó que la cuenta ficticia ya no existía. El cambio de identidad mientras el diálogo está abierto se comprobó en Jest.
- Firestore: el trabajador guarda el último Hogar saneado y puede repetir el Hogar en curso con el mismo alias. El fixture usa 12 Hogares y 101 movimientos en el primero, incluidos registros de una membresía anterior sin índice. **215 pruebas de reglas** verificaron la congelación y la prohibición de atribuir nuevas membresías iniciales a una cuenta ajena.
- Web: Google verifica la identidad vinculada y la confirma sin crear un UID ni sesión Firebase. La prueba local usa Auth y Firestore reales del emulador y respuestas de verificación Google simuladas. En Chrome, con correo y contraseña ficticios y Firebase local, se completó la eliminación y se consultó el comprobante tras recargar sin sesión. Pasaron **5 pruebas de la web**, incluida la pérdida de respuesta y de la primera consulta del comprobante. La ejecución de referencia de cierre técnico quedó en **1.446 pruebas Jest en 185 suites**, **24 pruebas de Functions**, TypeScript y ESLint sin errores.
- La [preparación de privacidad y tiendas](2026-12-05-privacidad-y-tiendas.md) registra la URL pública, Data Safety, declaración financiera, restauración y caducidades. Pendientes: certificar Google real en un origen HTTPS y Firebase de pruebas autorizados; resolver la retención del comprobante y los respaldos, el procedimiento de soporte, los límites de uso del enlace público y la documentación pública.
- **19 de diciembre (Claude Code):**
  - Retención acordada e implementada: comprobante 90 días, registro de borrado 37 días para cubrir copias de 30, y un comprobante vencido se trata como inexistente.
  - Límites en los callables públicos: `maxInstances` por parámetro, concurrencia 20 y App Check opcional solo en el endpoint web de Google, con reCAPTCHA v3 en la página si hay clave.
  - Firebase Hosting configurado para `web/account-deletion/` con cabeceras de seguridad.
  - Verificado en local: **25/25 Functions** en emuladores, **6/6 web** (`npm run test:web`) y **1.446/1.446 Jest**.
  - Una corrida de Jest simultánea con el emulador dio 7 fallos intermitentes, entre ellos `ReportsV2`; dos corridas sin carga pasaron completas.
  - Sin desplegar. Staging no tiene habilitada la API de Functions (plan Spark). El procedimiento, el costo y la matriz están en [certificación OAuth en staging](2026-12-19-certificacion-oauth-staging.md).
  - Siguen abiertos: OAuth real, el domicilio y la vigencia de la política, y el procedimiento de verificación de soporte.
- **19 de diciembre · Google OAuth real certificado en staging** (`https://easy-expenses-staging.web.app`, Chrome en Windows, cliente OAuth web de staging, facturación con la prueba gratuita de Google Cloud). Se desplegaron el secreto, las reglas, las 7 Functions y Hosting. Las dos funciones con disparador de Firestore necesitaron un reintento por la propagación inicial del agente de Eventarc. Las políticas TTL de los tres grupos quedaron en estado `ACTIVE`.
  - Línea base: 0 usuarios en Auth. La cuenta A se registró con Google mediante una página auxiliar local que reproduce el alta de la app; se le sembró un Personal ficticio con una cuenta y un movimiento.

  | Caso | Resultado |
  | --- | --- |
  | Cuenta Google nunca registrada (B) | Mensaje no revelador. Auth siguió con 1 usuario; B no quedó registrada. |
  | Cuenta vinculada (A) | El resumen mostró 1 Personal y 0 registros de la versión anterior. |
  | Cancelar en la vista previa | Sin trabajo ni comprobante; solo quedó la vista previa temporal. |
  | Confirmar con otra cuenta (B) | Rechazo con «Usa la misma cuenta de Google…». Sin trabajo, Auth sin cambios. |
  | Confirmar con A | Trabajo y comprobante `completed` y vista previa marcada como usada. Se borraron el espacio, el movimiento y `spaceRefs`, y Auth quedó en 0. Caducidades: 37,00 días para el trabajo y 90,00 para el comprobante, que no guarda UID. |
  | Recargar y consultar sin sesión | El comprobante guardado devolvió «Eliminamos la cuenta…». |
  | Correo y contraseña (cuenta sintética `@example.test`) | Reautenticación por contraseña y estado de `pending` a `completed`; Auth en 0. |

  - No probado en real: el vencimiento del desafío a los 5 minutos (cubierto en emuladores), App Check (desactivado), otros navegadores y la app Android contra staging.
  - Pendientes de la sesión 10: el domicilio y la vigencia de la política pública, y el procedimiento de verificación de soporte.

## Auditoría previa a tiendas · 12 de diciembre

**Google Play: envío bloqueado.** Falta una candidata de distribución firmada con configuración productiva, versión visible 2.0 y código de versión verificado, además del acceso de revisión, la documentación pública y las declaraciones de Play. El APK de QA no sirve para el envío.

Se aplicó [app-store-audit](https://github.com/mjmirza/app-store-compliance/tree/ad37ccf/skills/app-store-audit) en modo independiente (guard v2.5.7). La copia de archivos versionados por sí sola no detectó Android. Al añadir el proyecto nativo generado para RC0, sin claves ni salidas de compilación, reportó **0 críticos, 6 altos y 2 medios**. Las prioridades siguientes reflejan la evidencia revisada, no solo la clasificación automática.

| Prioridad | Patrón del guard | Evidencia y comprobación de salida |
| --- | --- | --- |
| Antes del AAB | `ANDROID-INSECURE-BACKUP` | APK QA: `allowBackup=true` sin reglas explícitas. Definir exclusiones para datos locales y sesión o desactivar respaldo en la configuración Expo. Probar restauración y transferencia entre dispositivos por separado. |
| Antes del AAB | `ANDROID-OVERLAY-TAPJACKING` | El guard señala debug, pero `SYSTEM_ALERT_WINDOW` también aparece en el APK QA release. Rastrear la dependencia y retirar el permiso si no es necesario. Revisar el manifiesto del AAB y los permisos de almacenamiento. |
| Antes del AAB | `BOTH-UNSAFE-DEEPLINK` | `app.config.ts` y APK: esquema genérico `myapp`. Inventariar enlaces y retornos OAuth antes de retirarlo o sustituirlo. Comprobar inicio de sesión y enlaces entrantes. |
| Antes de enviar | `GOOGLE-DATASAFETY-MISMATCH` | La línea señalada aplica `com.facebook.react`, no demuestra publicidad ni Analytics. Contrastar dependencias y tráfico de la candidata con [privacidad y tiendas](2026-12-05-privacidad-y-tiendas.md), Data Safety y [declaración de funciones financieras](https://support.google.com/googleplay/android-developer/answer/13849271?hl=es). Distinguir registro manual de gastos de servicios bancarios. |
| QA | `ANDROID-RUNTIME-PERMISSIONS` | Señala un test. El adaptador consulta permisos y expone `canAskAgain`. Probar denegación, bloqueo y recuperación de avisos propios. |
| Cuenta | `GOOGLE-12-TESTER-RULE` | Confirmar tipo de cuenta y, si aplica, completar la prueba cerrada antes de solicitar producción. |
| Seguimiento | `ANDROID-R8-OPTIMIZATION-MISSING`, `ANDROID-RESTORE-CREDENTIALS-REQUIRED` | Comprobar requisitos oficiales vigentes y configuración productiva. No asumir plazos obligatorios por el informe ni activar restauración automática de identidad. |

Repetir el guard sobre el proyecto nativo de la candidata y contrastarlo con el AAB. Verificar cuenta demo con datos sintéticos, backend disponible, capturas reales, política pública y eliminación dentro y fuera de la app. Usar la [plantilla de notas para revisión](https://github.com/mjmirza/app-store-compliance/blob/ad37ccf/templates/REVIEW-NOTES-TEMPLATE.md) sin guardar credenciales en Git. No había ficha local para auditar; el guard omitió el calendario regulatorio por falta de `python3`.

**App Store · posterior a Android.** El primer barrido Expo señaló `RN-PRIVACY-MANIFEST-MISSING`: no se declara `ios.privacyManifests` en `app.config.ts`. Inspeccionar el manifiesto agregado y los motivos de uso reales de cada SDK antes de declarar faltantes. Verificar identificador iOS, firma, privacidad, eliminación, regla 4.8 si se ofrece Google y requisitos de Apple vigentes. Repetir auditoría con el proyecto iOS, binario y ficha. No se evaluó una compilación iOS.

## Sesiones y criterios de salida

14 sesiones de 90–150 minutos (21–35 horas), más 3 de contingencia. Las esperas de Google Play se miden aparte.

- [x] **01 · Inventario:** ramas, alcance, configuración Android, bloqueos y ruta hacia RC0 documentados.
- [x] **02 · RC0:** integrar Hogar, pagos, eliminación, Espacios y consentimiento. Repetir Jest, reglas, Functions, TypeScript y ESLint; producir build Android QA con entorno explícito.
- [x] **03 · Afinación visual:** verificar Midnight Emerald, accesibilidad y estados. Comparar en Chrome el ajuste de la barra inferior. Locución de TalkBack trasladada a certificación Android.
- [x] **04 · Personal:** recorrido base Android de registro por correo, consentimiento, cuentas, movimientos, planificación y reportes completado con Firebase local.
- [x] **05 · Hogar:** recorrido base Android con dos usuarios y Firebase local: roles, invitaciones, pagos, salida y separación de espacios.
- [x] **06 · Integridad financiera:** saldos, recurrencias y cierre de mes conciliados; detalle, reedición y duplicación verificados con el importe actualizado en Android.
- [x] **07 · Seguridad y datos:** QA local y auditoría legada de producción completadas. Decisión sobre historial de prueba y pendientes de publicación documentados.
- [x] **08 · Resiliencia:** arranque, historial grande, desconexión, recuperación de sesión, latencia y pantalla pequeña probados en el AVD. Hallazgos de arranque y presentación documentados para RC1.
- [ ] **09 · RC1:** ajustes de la sesión 08 verificados; instalación limpia en API 24, API 35 y S23, y actualización QA en API 35. Escucha de TalkBack registrada en la APK de QA; sin escucha directa del panel sin título. Pendiente arranque del artefacto de distribución.
- [ ] **10 · Privacidad y tienda:** recorrido Android desde recuperación, reanudación de Hogares y web por contraseña verificados en QA; Google OAuth real certificado en staging el 19 de diciembre; retención, límites y TTL activos. Pendientes: domicilio y vigencia de la política pública y verificación de soporte. Ver [privacidad y tiendas](2026-12-05-privacidad-y-tiendas.md).
- [ ] **11 · AAB y ficha:** generar artefacto firmado, inspeccionar permisos efectivos y verificar firma, versión, API objetivo y ficha de tienda.
- [ ] **12 · Beta:** distribuir con autorización, certificar inicio de sesión con firma de Play y atender el informe previo al lanzamiento. Completar prueba cerrada si aplica.
- [ ] **13 · Publicación:** con autorización explícita y respaldo, validar compatibilidad y desplegar reglas → Functions → cliente. Confirmar disponibilidad pública tras revisión de Play.
- [ ] **14 · Estabilización:** vigilar Android Vitals, ANR, autenticación, Firebase y comentarios durante las primeras 24–72 horas.

**Criterio de publicación:** cero defectos críticos o graves y cero discrepancias financieras conocidas; pruebas y recorridos críticos aprobados sobre la candidata, declaraciones completas y recuperación preparada. Cada instalación en S23 requiere un `SI` vigente para esa variante. Commits, integraciones, despliegues y publicaciones requieren autorización.
