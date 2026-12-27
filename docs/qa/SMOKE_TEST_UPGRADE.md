# Guion de smoke test — upgrade Expo SDK 52 → 57 (PR-01)

Documento operativo de **S-01.1**. Se ejecuta manualmente sobre un **development
build instalado en dispositivo o emulador Android** (no Expo Go — el proyecto usa
`expo-dev-client` implícitamente vía `eas.json` perfil `development`; no probado
en iOS por falta de entorno, según S-01.1 y el criterio de cierre de PR-01: "iOS
cuando haya entorno").

Se corre **antes de empezar** (línea base en SDK 52, esta sesión) y **después de
cada salto** (S-01.2 … S-01.6), comparando siempre contra el resultado de la
línea base. Cualquier diferencia de comportamiento (no solo crash) se documenta
en la sesión del salto que la introdujo.

## Cómo registrar el resultado

Por cada corrida: fecha, SDK/commit contra el que se corrió, y por cada paso
`OK` / `FALLA (describir)` / `NO PROBADO (por qué)`. Pegar la tabla resultante en
la sección "Resultados de validación" de la sesión correspondiente
(`S-01.1` … `S-01.6`).

## Método de ejecución (sin manos en el dispositivo)

Usado en S-01.1 para correr este guion sin intervención manual, reutilizable en
S-01.2 … S-01.6:

1. `adb devices` para confirmar el device/emulador conectado.
2. `adb exec-out screencap -p > archivo.png` para capturar pantalla; revisar con
   una herramienta que lea imágenes.
3. **No estimar coordenadas de tap a ojo desde la captura** — el error de escala
   es fácil (la imagen se puede mostrar reescalada por la herramienta de
   visualización) y cuesta varios intentos fallidos. En su lugar:
   `adb shell uiautomator dump //sdcard/window_dump.xml` (con
   `MSYS_NO_PATHCONV=1` si se corre desde Git Bash en Windows, porque MSYS
   reescribe rutas que empiezan con `/`) seguido de
   `adb pull //sdcard/window_dump.xml archivo.xml`, y leer los `bounds="[x1,y1][x2,y2]"`
   del elemento por su `text=` para calcular el centro exacto en coordenadas
   reales del dispositivo.
4. `adb shell input tap X Y`, `adb shell input text "..."` (sin espacios
   problemáticos ni acentos — probado solo con ASCII simple) y
   `adb shell input swipe X1 Y1 X2 Y2 DURACION_MS` para scroll.
5. Evitar `adb shell input keyevent 4` (back del sistema) para cerrar el
   teclado dentro de un formulario: en la pantalla de login navegó a Home en
   vez de solo cerrar el teclado (probablemente porque coincidió con que la
   sesión persistida terminó de resolverse, no un efecto del propio back), y
   en un formulario de creación **descarta los datos sin confirmar** — hallazgo
   esperado dado que "confirmar antes de abandonar con cambios" es alcance de
   U-05.3, no un bug de esta sesión. Preferir tap fuera del campo de texto.

## Gotcha operativo: procesos de Metro huérfanos en Windows

`TaskStop` (o cerrar el proceso en segundo plano que corre `npx expo start` /
`npx expo run:android`) **no siempre mata el proceso `node.exe` real** que
Metro deja escuchando en el puerto 8081 — en Windows, `npx` puede dejar un
hijo desacoplado que sobrevive a la terminación del proceso padre. Señal: el
siguiente `npx expo start` falla con `Port 8081 is being used by another
process` y, en modo no interactivo, aborta en vez de preguntar.

Diagnóstico y solución, reproducido dos veces en S-01.1:

```sh
netstat -ano | grep ":8081"                          # localizar el PID que escucha
powershell -NoProfile -Command "Get-Process -Id <PID> | Select-Object Id,ProcessName,StartTime"  # confirmar que es el node.exe propio (por StartTime), no un proceso ajeno
powershell -NoProfile -Command "Stop-Process -Id <PID> -Force"
```

Verificar siempre `ProcessName`/`StartTime` antes de matar el proceso — no
asumir que el PID en el puerto 8081 es el que se acaba de lanzar; podría ser
la propia consola de Metro del usuario, que **no debe cerrarse** sin
confirmarlo primero (regla permanente de esta sesión: no reiniciar Metro sin
avisar).

## 1. Arranque y navegación completa

1. Abrir la app desde cero (cold start). El splash se oculta cuando terminan de
   cargar las fuentes Sora y la sesión (`src/app/index.tsx`).
2. Si no hay sesión: aterriza en Landing. Si hay sesión activa: aterriza en
   `Inicio` con las cuatro tabs visibles (`Inicio`, `Transacciones`, `Pagos`,
   `Reportes` — ver `src/navigation/bottomTab/index.tsx`).
3. Navegar a las cuatro tabs en orden y volver a `Inicio`. Verificar que cada
   tab carga sin pantalla en blanco ni warning visual de layout roto.
4. Abrir `Configuration` desde el menú de la barra superior (`AppBarMenu`) y
   volver atrás con el header back button.
5. Abrir `CreateCategory` desde Configuración y volver atrás.

## 2. Autenticación por correo

1. Cerrar sesión (si hay una activa) desde Configuración.
2. Registrar un usuario de prueba nuevo con correo + contraseña.
3. Cerrar sesión y volver a iniciar sesión con ese mismo usuario.
4. Probar "¿Olvidaste tu contraseña?" hasta el punto de que se dispare el correo
   de Firebase (no hace falta completar el cambio de contraseña para el smoke,
   basta con confirmar que la acción no crashea ni cuelga).
5. Dejar la sesión iniciada con el usuario de prueba para los pasos siguientes.

**No usar una cuenta real** para este smoke test — usar un usuario de prueba
dedicado, dado el riesgo documentado en `docs/ENTORNOS.md` §3 (no hay separación
de entorno todavía; cualquier escritura de prueba local toca el proyecto real).

## 3. CRUD de transacción

1. Crear un ingreso desde el FAB (o la acción equivalente en `Transacciones`).
2. Crear un gasto, asignándole una categoría existente.
3. Editar el gasto recién creado (cambiar monto o nota) y guardar.
4. Confirmar que ambos movimientos aparecen en la lista de `Transacciones` y en
   `Inicio` ("Recientes").
5. Eliminar el ingreso creado en el paso 1 y confirmar que desaparece de la
   lista.

## 4. CRUD de pago (Payments)

1. Crear un pago no recurrente con vencimiento a futuro.
2. Editarlo (cambiar el monto o la fecha de vencimiento).
3. Marcarlo como pagado (o el flujo equivalente vigente en `Payments`) y
   confirmar que el estado visual cambia.
4. Eliminarlo y confirmar que desaparece de la lista.

## 5. Reportes con gráficos

1. Abrir la tab `Reportes`.
2. Confirmar que el gráfico radial/dona y el gráfico de barras
   (`react-native-gifted-charts`) **renderizan** sin `Element type is invalid` ni
   pantalla en blanco — este es el punto de mayor riesgo real conocido: U-00.1
   ya documentó que estos componentes fallan bajo `react-test-renderer` en Jest
   por interop ESM/CJS de `gifted-charts-core`; el smoke en dispositivo real es
   la única verificación disponible hasta que ese gap se resuelva.
3. Cambiar de periodo/mes si el selector está disponible y confirmar que el
   gráfico se actualiza sin crash.

## 6. Cierre

1. Volver a `Configuration` y cerrar sesión del usuario de prueba.
2. Confirmar que la navegación entera (todas las tabs + Configuración +
   crear/editar transacción y pago) se completó **sin crash de proceso** y sin
   quedarse colgada en ningún loading infinito.

---

## Puntos de atención específicos por riesgo de librería (de la matriz de S-01.1)

- **`react-native-reanimated`**: los cinco componentes que animan con
  `Animated.timing` (`AppButton`, `AppComboBox`, `MultiSelect`, `PaymentCard`,
  `TransactionCard` — ver U-00.2 punto 6) no usan Reanimated directamente
  (usan la API `Animated` de React Native), pero Reanimated sí interviene en
  gestos de navegación / bottom sheets nativos si los usa alguna librería de
  navegación por debajo. Vigilar cualquier warning de "Reanimated 2/3" en
  consola durante el paso 1.
- **`react-native-gifted-charts`**: paso 5 arriba.
- **`firebase`**: pasos 2, 3 y 4 (Firestore + Auth). Vigilar específicamente
  errores de conexión o de persistencia de sesión (AsyncStorage) tras cada
  salto, dado que `initializeAuth` con `getReactNativePersistence` es
  sensible a cambios de la nueva arquitectura de RN.
- **`react-native-svg`**: los iconos SVG del header (`IconApp`,
  `EasyExpenses`) se ven en el paso 1. Cualquier icono roto o con proporciones
  incorrectas se documenta ahí.
