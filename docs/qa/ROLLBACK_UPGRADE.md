# Procedimiento de rollback — upgrade Expo SDK 52 → 57 (PR-01)

Documento operativo de **S-01.1**. Un salto de SDK = un commit verificable
(regla de S-01.2 … S-01.6). Este procedimiento asume esa disciplina: si algún
salto no produjo un commit propio y aislado, el rollback aquí descrito no
aplica y hay que resolverlo manualmente antes de continuar.

## Punto de retorno seguro antes de empezar

1. Confirmar que `git status` está limpio y que **S-01.1 se commiteó por
   separado** antes de tocar cualquier dependencia (regla del §2 de las reglas
   de sesión: nunca mezclar sesiones en un commit).
2. Anotar el hash del commit de cierre de S-01.1 aquí mismo cuando se cierre la
   sesión — es el punto de retorno de todo PR-01. `android/` e `ios/` (si
   llegara a existir) están fuera de git (`.gitignore`), así que el punto de
   retorno real es **commit + `package-lock.json` + carpeta nativa
   regenerada**, no un estado de carpetas nativas congelado.

## Por qué no hace falta un tag por salto

`package-lock.json` está versionado y cada salto es su propio commit: volver a
un estado anterior es `git checkout <commit-del-salto-anterior>` seguido de
`npm ci` (instalación limpia desde el lockfile exacto de ese commit) y
regeneración de la carpeta nativa. No se necesita un tag adicional por salto
mientras se respete "un commit por salto"; si en algún punto se prefiere más
seguridad, un tag ligero (`git tag pr01-sdk53-ok`) es gratis de añadir en el
momento de cerrar esa sesión.

## Procedimiento de rollback (a ejecutar si un salto rompe algo irrecuperable en la sesión)

1. **No seguir intentando arreglar en caliente** más allá del tiempo de la
   sesión — la regla del plan es explícita: "si un salto rompe algo que no se
   puede resolver en la sesión, no se avanza al siguiente; se cierra la sesión
   con el riesgo documentado y el bloqueo explícito." El rollback es para
   cuando se decide **abandonar** el intento de ese salto, no para cada error
   menor.
2. Confirmar `git status`; si hay cambios sin commitear del intento fallido,
   decidir con el usuario si se descartan (`git restore` / `git clean -fd`
   sobre archivos de trabajo, nunca sin confirmar qué se pierde) o se guardan
   aparte (`git stash`) para diagnóstico posterior.
3. `git checkout <commit-del-salto-anterior-verificado>` (o `git switch` si ya
   existe una rama). No usar `git reset --hard` sobre `DEV` sin autorización
   explícita — el checkout a un commit conocido es reversible sin destruir
   historia.
4. Borrar `node_modules/` y la carpeta nativa generada
   (`android/`, y `ios/` si existe): ambas están fuera de git y pueden quedar
   con artefactos del intento fallido (versiones de Gradle, pods, caches de
   Metro) que no se limpian solo con el checkout.
5. `npm ci` (instalación limpia desde el `package-lock.json` de ese commit).
6. Regenerar la carpeta nativa: `npx expo prebuild --clean` si el flujo del
   proyecto lo requiere, o `npx expo run:android` si se reconstruye
   directamente (confirmar con el usuario cuál usar, ya que no se debe
   arrancar Metro por cuenta propia salvo que la sesión lo requiera
   explícitamente para esta verificación puntual).
7. Reinstalar el development build resultante en el dispositivo/emulador y
   correr el guion de [`SMOKE_TEST_UPGRADE.md`](SMOKE_TEST_UPGRADE.md) contra
   él para confirmar que el punto de retorno sigue sano.
8. Documentar en la ficha de la sesión abandonada: qué se intentó, por qué se
   revirtió, y qué haría falta (librería, workaround, versión mínima de algo)
   para reintentarlo en una sesión futura.

## Registro de puntos de retorno verificados

| Salto | Commit de cierre | Fecha | Smoke test |
| --- | --- | --- | --- |
| Línea base SDK 52 (S-01.1) | `a245017` | 2026-08-10 | OK (parcial — ver ficha S-01.1: sin CRUD de pago ni auth por correo) |
| SDK 52→53 (S-01.2) | `8b1c06e` | 2026-08-10 | OK (arranque, navegación, reportes con gráficos, CRUD de transacción; ver ficha S-01.2) |
| SDK 53→54 (S-01.3) | `2e46b3f` | 2026-08-11 | OK tras fix de edge-to-edge (arranque, navegación, layout, reportes con gráficos, CRUD; ver ficha S-01.3) |
| SDK 54→55 (S-01.4) | `996411f` | 2026-08-11 | OK tras dos fixes de inset duplicado, top y bottom (arranque, navegación, header, tab bar, reportes con gráficos, CRUD de transacción, auth por correo de punta a punta; ver ficha S-01.4) |
| SDK 55→56 (S-01.5) | `5933888` | 2026-08-11 | OK tras retirar expo-router y declarar `NavigationContainer` explícito (arranque, cuatro tabs, reportes con gráficos, CRUD de transacción crear+eliminar; ver ficha S-01.5). Pago y auth por correo no probados esta vez |
| SDK 56→57 (S-01.6) | `6a69655` | 2026-08-11 | OK, sin fixes de código necesarios (arranque, cuatro tabs, reportes con gráficos, CRUD de transacción crear+eliminar; ver ficha S-01.6). Pago y auth por correo no probados esta vez |

Cada sesión de salto añade su fila al cerrar. Si una fila queda con "smoke
test: FALLA", esa sesión no está cerrada según el criterio del plan aunque
exista un commit — el commit documenta el intento, no sustituye el cierre.
