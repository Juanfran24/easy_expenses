# ADR-0010: Formulario de transacción v2 (S-05.5) construido y probado, pero no enlazado desde el FAB/lista hasta el cutover de S-05.8

- **Estado**: aceptada
- **Fecha**: 2026-08-13
- **Sesión**: S-05.5

## Contexto

La ficha S-05.5 pide "rediseñar el formulario según la matriz del §8.2 con tres
tipos desde el inicio" y declara como Salida "un formulario que corresponde al
modelo real" — construido sobre `createTransaction`/`updateTransaction`
(S-05.4) y `spaces/{spaceId}/categories` (lectura completada en esta misma
sesión). No dice explícitamente si ese formulario debe reemplazar ya el que
usan el FAB y la lista de Transacciones hoy (`CreateAndEditTransactions`, v1).

Dos hechos verificables pesan sobre esa pregunta:

1. `spaces/{spaceId}/transactions` y `spaces/{spaceId}/categories` siguen sin
   reglas de Firestore propias (deuda documentada explícitamente en
   S-05.2/S-05.3/S-05.4) — el deny-by-default las protege del SDK cliente
   real. Conectar el flujo principal de creación/edición al formulario v2 ya
   mismo haría que cualquier lectura de categorías o escritura de
   transacciones fallara con `permission-denied` en un dispositivo/emulador
   real, fuera del entorno de pruebas (mockeado) o del Admin SDK de
   migración (que ignora las reglas).
2. El plan reserva explícitamente el cutover a v2 (cambiar qué ven y qué
   escriben los usuarios reales) a **S-05.8 — Cutover con feature flag 🔐**:
   "cambiar la lectura principal a v2 manteniendo lectura legado durante una
   ventana definida", con reversión posible. S-05.5/S-05.6/S-05.7 construyen
   las piezas v2 (formulario, lista, detalle); el plan no dice en ningún
   punto anterior a S-05.8 que esas piezas deban ser ya la ruta principal.

Se consultó explícitamente con el usuario antes de implementar (mismo patrón
que ADR-0007/0008/0009): ¿conectar ya el FAB/lista al formulario v2, o
construirlo completo y probado sin enlazarlo hasta el cutover?

## Decisión

- El formulario v2 (`src/screens/Transactions/CreateTransactionV2`) se
  construye completo — tres tipos desde el inicio, monto canónico,
  sugerencias recientes, todas las invariantes de §9.1 — y se registra como
  ruta real en el navigator (`CreateTransactionV2`) para poder navegarse y
  probarse.
- El FAB (`SpeedFabView`) y la lista de Transacciones **no se tocan**: siguen
  creando/editando transacciones v1 (`CreateAndEditTransactions`) exactamente
  igual que antes de esta sesión.
- Nada en la app real navega a `CreateTransactionV2` todavía. Queda listo
  para que S-05.6 (lista v2) y S-05.7 (detalle v2) lo enlacen cuando exista
  un consumidor de lectura real, y para que S-05.8 lo vuelva la ruta
  principal en el cutover.

## Consecuencias

- Ningún usuario real puede toparse con un `permission-denied` por esta
  sesión: nada nuevo se ejecuta contra Firestore real fuera de las pruebas
  (repositorios mockeados) hasta que una sesión futura añada las reglas
  faltantes y/o haga el cutover.
- El formulario v2 no tiene evidencia visual de dispositivo/emulador real
  esta sesión (anexo §12.3): capturas en 360/430 px requerirían o bien
  arrancar Metro (prohibido salvo autorización explícita, no dada aquí) o
  navegar contra un backend real que hoy rechazaría las lecturas de
  categorías. La evidencia de esta sesión son las pruebas de componente
  (`react-test-renderer`) que cubren datos, vacío, carga y error — mismo
  nivel que ya usa el resto de pantallas de este PR, documentado como
  sustituto explícito, no como evidencia visual completa.
- S-05.6/S-05.7 heredan la responsabilidad de decidir cuándo enlazar esta
  pantalla desde una lectura real (probablemente cuando exista un listado v2
  que la necesite); no está fijado en qué sesión exacta ocurre ese enlace,
  solo que no es esta.
- Bug conocido no oculto: si alguna sesión intermedia agrega las reglas de
  Firestore antes de tiempo y alguien enlaza el FAB manualmente sin pasar por
  S-05.8, el formulario funcionaría, pero las transacciones creadas no
  aparecerían en la lista actual (todavía v1, `ScrollView`/Zustand) hasta que
  S-05.6 exista — riesgo silencioso a evitar, motivo adicional para no
  enlazar antes del cutover planeado.

## Alternativas consideradas

- **Conectar ya el FAB al formulario v2.** Descartado: requeriría además
  escribir en esta misma sesión las reglas de Firestore para
  `transactions`/`categories` v2 (fuera del alcance que la ficha describe,
  "no adelantes módulos de PRs posteriores"), y aun así las transacciones
  creadas quedarían invisibles en la lista (todavía v1) hasta S-05.6 — una
  experiencia rota a propósito, no una mejora real.
- **No registrar la ruta en el navigator todavía.** Descartado: sin una ruta
  real no hay forma de navegar a la pantalla ni de que S-05.6/S-05.7 la
  reutilicen sin volver a tocar `navigation/index.tsx`; el registro en el
  navigator no implica que el FAB apunte ahí.
