# Plan técnico de potenciación de Easy Expenses

Versión del documento: 1.0  
Fecha del análisis: 2026-08-09  
Repositorio: <https://github.com/Juanfran24/easy_expenses>  
Rama analizada: `origin/DEV`  
Commit base: `a510233e2ad2c8e59dde122a8b0c20a2b5f177e3`  
Figma de referencia: <https://www.figma.com/design/pkfMsy5EgYQdEnBidoRzDz/Easy-Expenses?node-id=0-1>  
*(corregido 2026-08-10: este archivo reemplaza al citado en la v1.0 de este documento, `D2fxWITsB58JZeb0EbPgcg`, que era el inaccesible)*

## 1. Propósito

Este documento es el plan de ejecución para transformar Easy Expenses desde un registrador personal de ingresos y gastos en una herramienta financiera útil para decisiones cotidianas, con una evolución controlada hacia uso familiar y entre amigos, sin comprometer integridad de datos, privacidad ni una futura publicación en Google Play y App Store.

No se propone agregar pantallas aisladas ni más gráficos sobre el modelo actual. La prioridad es corregir primero la semántica financiera: cuentas, transferencias, obligaciones, recurrencias, presupuestos y propiedad compartida. Home y Reportes deben consumir ese modelo y responder preguntas accionables.

## 2. Instrucciones obligatorias para el agente ejecutor

1. Partir de `origin/DEV` y verificar que el commit base sea `a510233`. Si la rama avanzó, comparar los cambios antes de aplicar este plan; no sobrescribir trabajo posterior.
2. Leer `plan-easyExpenses.prompt.md` antes de modificar código. Las fases de estabilización y tipado ya ejecutadas no deben repetirse.
3. Trabajar mediante ramas y PRs pequeños. No combinar migración de datos, rediseño visual y actualización mayor de Expo en un solo PR.
4. No desplegar reglas, índices, funciones, migraciones ni borrar datos de Firebase sin confirmar proyecto y entorno. Construir y probar primero contra Firebase Emulator Suite y un proyecto de staging.
5. No ejecutar una migración de producción sin exportación previa, modo `dry-run`, conteos de control y autorización explícita.
6. Mantener compatibilidad de lectura durante la migración. Eliminar el esquema legado solo después de validar una versión estable.
7. Todo cambio de dominio debe incluir pruebas de invariantes. Todo cambio de reglas debe incluir pruebas con `@firebase/rules-unit-testing`.
8. Zustand debe quedar limitado a estado local o preferencias. El estado remoto de Firestore debe exponer `loading`, `error`, reintento e invalidación de forma explícita.
9. No afirmar que la app es “segura”, que “aumenta riqueza” ni que ofrece asesoría financiera. Ajustar el copy a capacidades demostrables.
10. Para cada PR, entregar: cambios, migración si aplica, pruebas, estados vacío/error/carga, accesibilidad, capturas y riesgos conocidos.

## 3. Alcance y limitación de Figma

> **Compuerta cerrada el 2026-08-10.** El archivo que reemplazó al original sí permite inspección y quedó auditado nodo por nodo en [ANEXO_UI_UX_EASY_EXPENSES_DEV.md](ANEXO_UI_UX_EASY_EXPENSES_DEV.md) §2. Esta sección se conserva como registro de la limitación original; el inventario, la decisión de fuente de verdad por pantalla y los estados no diseñados ya están resueltos en el anexo, que es de lectura obligatoria antes de cualquier PR que cambie pantallas.

El plugin de Figma autenticó la cuenta conectada, pero el archivo devolvió una restricción de acceso que exige permiso de edición. Por ello no fue posible realizar una inspección nodo por nodo, extraer tokens ni comparar medidas exactas. Como el propio diseño está incompleto, este análisis usa como fuente principal las vistas implementadas en `origin/DEV`.

El trabajo de dominio, repositorios, migración y reglas no queda bloqueado. Antes de cada PR que modifique composición visual, el agente debe completar esta compuerta:

- Obtener acceso del plugin al archivo o recibir enlaces con `node-id` de las pantallas afectadas.
- Inventariar componentes, tipografía, colores, espaciado y estados existentes.
- Marcar para cada pantalla si manda Figma, la implementación actual o una nueva decisión de producto.
- Preservar la identidad visual existente; no inventar un design system paralelo.
- Diseñar también carga, vacío, error, offline, validación y permisos, aunque Figma no los contenga.

## 4. Veredicto ejecutivo

La base técnica es rescatable: Expo/React Native, TypeScript, Firebase, Formik/Yup y Zustand permiten seguir iterando. La rama `DEV` ya eliminó buena parte del tipado inseguro y normalizó fechas y servicios. El principal problema no es el stack ni la cantidad de pantallas, sino que el modelo actual confunde conceptos financieros diferentes.

Las cinco apuestas de mayor valor, en este orden, son:

1. Cuentas reales y transferencias. Sin saber dónde está el dinero, “saldo disponible” no es confiable y “efectivo/electrónico” aporta poca información.
2. Obligaciones y recurrencias con estado. Un pago debe poder estar programado, próximo, vencido o pagado; pagarlo debe crear el gasto relacionado.
3. Presupuestos y Home accionable. El usuario necesita saber qué puede atender hoy, qué categoría va fuera de ritmo y qué vence pronto.
4. Espacios personales y compartidos. La colaboración debe modelarse con membresías y roles, no agregando más `userId` a documentos globales.
5. Gastos divididos y liquidaciones. Es valioso para amigos, pero debe construirse sobre espacios, cuentas, transacciones y reglas ya confiables.

Más gráficos antes de estas cinco bases solo presentarían con mayor detalle información incompleta o mal definida.

## 5. Línea base técnica validada

| Área | Estado observado en `origin/DEV` | Implicación |
| --- | --- | --- |
| Runtime | Expo `~52.0.49`, React Native `0.76.9`, React `18.3.1` | La app está cinco SDK detrás de la guía oficial actual de Expo, que apunta a SDK 57 al 2026-08-09. |
| Persistencia | Firebase Web SDK `^11.6.0`, colecciones raíz con `userId` | Adecuado para prototipo individual; insuficiente para colaboración y reglas por espacio. |
| Estado | Zustand 5 mezcla preferencias, colecciones remotas y acciones asíncronas | Los errores se registran en consola y pueden terminar mostrándose como “sin datos”. |
| Formularios | Formik + Yup | Se puede conservar. Faltan invariantes monetarias y validación del modelo persistido. |
| Navegación | Expo Router como entrada y React Navigation en la aplicación | Funciona, pero conviene decidir una estrategia y evitar dos fuentes de verdad de rutas. |
| TypeScript | `npx tsc --noEmit` finaliza sin errores | Buena base para refactor incremental. |
| Lint | ESLint directo: 0 errores y 23 advertencias | Hay dependencias faltantes en hooks, variables sin uso y deuda menor que debe llevarse a cero. |
| Pruebas | Jest finaliza indicando que no encontró pruebas | No existe red de seguridad para cálculos, migraciones ni reglas. |
| Auditoría npm | 261 avisos transitivos: 11 críticos, 70 altos, 48 moderados y 132 bajos en la instantánea analizada | No significa que todos sean explotables en runtime móvil; exige separar tooling/runtime y resolver mediante actualización del stack antes de publicar. |
| Firebase config | No se encontraron `firestore.rules`, `firestore.indexes.json` ni `firebase.json` | Las reglas reales no están versionadas ni son verificables desde el repositorio. Bloqueador de publicación. |
| Configuración iOS | Falta `bundleIdentifier` | Bloqueador de build/publicación iOS. |
| Moneda | Store inicia en `COP`, UI concatena `COP` y el selector está deshabilitado | La moneda funciona como formato, no como dato financiero. |

## 6. Hallazgos concretos del producto actual

### 6.1 Home

| Hallazgo | Evidencia | Riesgo | Corrección |
| --- | --- | --- | --- |
| “Saldo disponible” usa ingreso histórico menos gasto histórico | `src/screens/Home/index.tsx` recorre todas las transacciones | No representa saldos reales de efectivo, bancos o billeteras | Sustituir por suma de balances de cuentas incluidas. |
| “Ingresos vs gastos del mes” usa también todo el histórico | La función de gráfico no filtra por periodo | Etiqueta y dato no coinciden | Consumir un selector de periodo compartido y mostrar comparación mensual. |
| El donut calcula ingreso sobre ingreso + gasto | `income / (income + expense)` | Porcentaje difícil de interpretar; no es tasa de ahorro | Reemplazar por flujo neto y tasa de ahorro `(ingreso - gasto) / ingreso`, explicando casos sin ingreso. |
| “Recientes” ordena ascendente y toma tres | `sort(a.date - b.date).slice(0, 3)` | Muestra las tres más antiguas del mes | Orden descendente, identificadores estables y periodo explícito. |
| La tarjeta de vencimiento está comentada | `NotificationCard` no se renderiza | Home no alerta ni permite actuar | Alimentarla con `BillOccurrence` próximas o vencidas y una acción “Marcar pagado”. |
| Carga solo transacciones y depende de efectos globales para lo demás | `fetchTransactions()` | Estados inconsistentes al entrar, volver o cambiar usuario | Queries por módulo y una consulta agregada de dashboard. |

### 6.2 Pagos

| Hallazgo | Evidencia | Riesgo | Corrección |
| --- | --- | --- | --- |
| “Fuente de pago” se llena con categorías de ingreso | `src/screens/Payments/index.tsx` filtra `category.type === "Ingreso"` | Concepto incorrecto; una categoría no es una fuente de fondos | Crear `Account` y usar `defaultAccountId`. |
| Permite varias categorías sin montos de distribución | `categories: string[]` | No se sabe cuánto corresponde a cada categoría | Para v1 usar una categoría; dejar asignaciones múltiples para una función de split real. |
| `alertDaysBefore` solo se guarda | No existe `expo-notifications` ni agenda | La UI promete una alerta que no ocurre | Programar y reconciliar notificaciones; mostrar permiso y estado. |
| Editar fuerza `isPaid: false` y `paidDate: null` | `handleSavePayment()` | Un pago realizado puede reabrirse al editar | Usar una máquina de estados y preservar estado salvo acción explícita. |
| La tarjeta muestra `createdAt`, no vencimiento | `src/components/PaymentCard/index.tsx` | Oculta el dato principal | Mostrar `dueAt`, estado y cuenta/categoría. |
| El borrado existe en servicio y tarjeta, pero no se conecta | `Payments` no pasa `onDelete` | Acción muerta | Conectar con confirmación o reemplazar por archivar/cancelar. |
| `markAsPaid` no se usa y solo cambia el documento | `src/services/payments.ts` | El gasto no entra en saldos ni reportes | Batch atómico: crear transacción + actualizar ocurrencia + cancelar alerta. |

### 6.3 Transacciones

| Hallazgo | Evidencia | Riesgo | Corrección |
| --- | --- | --- | --- |
| Solo existen ingreso y gasto | Modelo `type: "ingreso" \| "gasto"` | Mover dinero entre cuentas se cuenta erróneamente como gasto/ingreso | Agregar `transfer` con cuenta origen y destino. |
| `paymentMethod` solo distingue efectivo/electrónico | Modelo y formulario | Información demasiado gruesa y redundante | Derivarla del tipo de cuenta y retirarla después de migrar. |
| “Fijo/variable” se trata como recurrencia parcial | `localTypeTransaction`, `endDate`, `dayOfMonth` | Una transacción histórica queda mezclada con una regla futura | Conservar `costNature` opcional y crear `RecurringRule` separado. |
| `dayOfMonth` está modelado pero no se persiste desde el formulario | Código comentado/incompleto | La recurrencia no puede operar | Moverlo a la regla con frecuencia, zona horaria y fin. |
| Etiqueta “Tipo de ingreso” aparece también para gasto | `src/screens/Transactions/CreateAndEdit/index.tsx` | Confusión de formulario | Etiqueta contextual o retirar si se sustituye por recurrencia. |
| Validación de monto no expresa `> 0` ni entero seguro | Esquemas Yup actuales | Montos cero, inválidos o con precisión ambigua | Parsear a unidad mínima y validar entero positivo seguro. |
| Lista usa `ScrollView` y recalcula el filtro varias veces | `src/screens/Transactions/index.tsx` | Escala mal con historial amplio | `FlatList`, selector memoizado, búsqueda y paginación. |

### 6.4 Reportes

| Hallazgo | Evidencia | Riesgo | Corrección |
| --- | --- | --- | --- |
| “Presupuesto del mes” muestra ingresos | `currentMonthStats.incomeTotal` | Presenta un concepto inexistente | Mostrar presupuesto real o renombrar temporalmente a “Ingresos del mes”. |
| `selectedYear` no se usa | Estado sin consumidores | Filtro ficticio | Implementar periodo común o eliminarlo. |
| Ingresos y gastos se apilan en una misma barra | `StackedBarChart` | La altura representa un total sin interpretación financiera | Barras agrupadas o líneas separadas, más flujo neto. |
| No hay comparación con periodo anterior | Solo mes actual y seis meses | Difícil detectar cambio | Delta absoluto/porcentual, cuidando división por cero. |
| No existe drill-down | Donut sin navegación contextual | El gráfico no ayuda a corregir conducta | Tocar categoría abre transacciones filtradas. |
| No hay filtros por cuenta, miembro o estado | Pantalla fija | Pierde valor al añadir familia/cuentas | Filtro global de espacio, periodo, cuenta, categoría y miembro. |

### 6.5 Autenticación, configuración y publicación

| Hallazgo | Evidencia | Riesgo | Corrección |
| --- | --- | --- | --- |
| `onAuthStateChanged` no devuelve `unsubscribe` y el efecto depende de `user` | `src/context/AuthContext/AuthProvider.tsx` | Suscripciones duplicadas y cargas repetidas | Registrar una vez, devolver unsubscribe y separar bootstrap de sesión. |
| Carga categorías, transacciones y pagos secuencialmente | Mismo provider | Inicio lento y acoplamiento | Cargar queries independientes en paralelo después de resolver sesión/espacio. |
| Login Google es una función vacía | `handleGoogleLogin` | Botón visible que no hace nada | Ocultar hasta implementarlo o completarlo con pruebas. |
| Botones Apple no tienen acción | Pantallas de autenticación | Falla funcional y de revisión | Ocultar o implementar. Si se usa login social en iOS, revisar guideline 4.8. |
| “Eliminar cuenta” no tiene `onPress` | Configuración | Incumple expectativas y requisitos de tiendas | Flujo real con reautenticación, borrado de datos y confirmación. |
| `useAuth()` se llama antes de montar `AppProvider` | `src/app/index.tsx` | El splash consulta el valor por defecto, no la sesión real | Mover el consumidor debajo del provider. |
| Selector de moneda deshabilitado y no persistido | Configuración | Da una falsa expectativa de conversión | Definir moneda del espacio/cuenta; no cambiar solo el símbolo. |
| Categorías solo pueden crearse | Configuración | Duplicados y desorden | Listar, editar, archivar y evitar borrar si están referenciadas. |

## 7. Estrategia de producto y priorización

### 7.1 Capas de valor

| Prioridad | Capacidad | Valor principal | Dependencia | Decisión |
| --- | --- | --- | --- | --- |
| P0 | Integridad, reglas, pruebas y actualización de stack | Evita pérdida o exposición de datos | Ninguna | Ejecutar primero. |
| P1 | Cuentas y transferencias | Saldo real y origen/destino del dinero | P0 | Núcleo del nuevo modelo. |
| P1 | Obligaciones y recurrencias | Anticipa vencimientos y reduce omisiones | Cuentas | Reemplaza el módulo Pagos actual. |
| P1 | Presupuestos | Convierte historial en límites accionables | Transacciones v2 | Antes de rediseñar Home. |
| P1 | Home accionable | Resume lo que requiere atención hoy | Cuentas, obligaciones, presupuestos | No implementar con mocks permanentes. |
| P2 | Metas de ahorro | Ayuda a reservar dinero con propósito | Cuentas y transferencias | Vincular aportes, no duplicar montos. |
| P2 | Espacios familiares | Colaboración con roles y trazabilidad | Reglas por espacio | Segundo gran hito. |
| P3 | Gastos entre amigos y liquidaciones | Reparte y salda obligaciones grupales | Espacios compartidos | Mantener separado de presupuesto familiar. |
| P3 | Exportación/importación y respaldo | Portabilidad y confianza | Esquema estable | Relevante antes de tiendas. |

### 7.2 Qué no priorizar todavía

- Sincronización bancaria automática: requiere proveedores, cumplimiento, costos y manejo de credenciales fuera del alcance actual.
- Conversión multimoneda: sin tasas históricas, sumar monedas produce cifras falsas. En v1, cada espacio debe operar con una moneda base y las cuentas deben coincidir.
- “IA financiera”: primero deben existir datos consistentes. Los insights iniciales serán reglas transparentes y verificables.
- Inversiones, trading, créditos o asesoría: cambian el perfil regulatorio y de riesgo del producto.
- OCR de recibos: útil después de estabilizar formularios, adjuntos y privacidad.
- Auto-publicar transacciones recurrentes sin confirmación: en el MVP se crean ocurrencias pendientes; el usuario confirma.

## 8. Experiencia objetivo por módulo

### 8.1 Cuentas

Nueva vista `Accounts`:

- Listado de efectivo, cuenta bancaria, ahorro y billetera digital.
- Saldo por cuenta y total del espacio.
- Crear, editar nombre, color, saldo inicial y orden.
- Archivar; no eliminar una cuenta referenciada.
- Historial filtrado por cuenta.
- Acción “Transferir” con origen, destino, monto, fecha y nota.
- V1 solo admite cuentas de activo y la moneda base del espacio.
- Tarjetas de crédito se aplazan hasta implementar semántica de pasivo, ciclo de corte, fecha de pago y abonos.

### 8.2 Transacciones v2

El formulario debe empezar con tres tipos: gasto, ingreso y transferencia.

| Campo | Ingreso | Gasto | Transferencia |
| --- | --- | --- | --- |
| Monto | Requerido | Requerido | Requerido |
| Moneda | Derivada de cuenta/espacio | Derivada de cuenta/espacio | Origen y destino deben coincidir en v1 |
| Cuenta | Destino | Origen | Origen y destino distintos |
| Categoría | Requerida | Requerida | No aplica |
| Fecha/hora | Requerida | Requerida | Requerida |
| Pagador/comercio | Opcional | Opcional | No aplica |
| Naturaleza fija/variable | No aplica inicialmente | Opcional | No aplica |
| Nota | Opcional | Opcional | Opcional |
| Etiquetas | P2 | P2 | P2 |
| Hacer recurrente | Crea regla aparte | Crea regla aparte | Fuera de v1 |

Reglas de UX:

- Monto primero, teclado numérico y formato de moneda sin perder el valor canónico.
- Guardar `amountMinor`, nunca la cadena formateada.
- Mostrar cuenta y categoría recientes como sugerencias, sin seleccionarlas de forma silenciosa.
- Permitir duplicar una transacción desde el detalle.
- Si procede de una obligación, mostrar vínculo y evitar crear duplicados.
- El detalle debe mostrar autor, cuenta, categoría, estado, fecha y entidad relacionada.

### 8.3 Obligaciones y pagos programados

Renombrar la vista de “Pagos no recurrentes” a “Obligaciones”. Separar formulario y listado: la pantalla principal muestra estados y un botón de creación; crear/editar usa una pantalla o modal dedicado.

Campos v1:

- Nombre.
- Monto y moneda derivada.
- Fecha y hora de vencimiento.
- Cuenta predeterminada opcional.
- Una categoría de gasto.
- Repetición: ninguna, semanal, mensual o anual.
- Intervalo y regla correspondiente: día de semana o día del mes.
- Fin: nunca, fecha o número de ocurrencias.
- Recordatorios: lista de offsets, por ejemplo 7, 3 y 1 día antes.
- Nota opcional.

Estados de una ocurrencia:

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> due: llega vencimiento
    due --> overdue: pasa vencimiento
    scheduled --> paid: pago anticipado
    due --> paid: confirmar pago
    overdue --> paid: confirmar pago
    scheduled --> skipped: omitir
    due --> skipped: omitir
    paid --> due: deshacer con confirmación
```

`due` y `overdue` son estados efectivos derivados de `dueAt`, la zona horaria y el reloj; no requieren escribir un documento solo porque pasó el tiempo. En persistencia basta `scheduled`, `paid` o `skipped`. La UI y las queries calculan próximo, vence hoy o vencido a partir de una ocurrencia programada.

La acción “Marcar pagado” debe ejecutar un batch atómico:

1. Validar que la ocurrencia no tenga `linkedTransactionId`.
2. Crear una transacción de gasto con cuenta, categoría, monto y fecha efectiva.
3. Actualizar la ocurrencia a `paid`, guardar `paidAt` y `linkedTransactionId`.
4. Cancelar la notificación local asociada.
5. Invalidar queries de obligaciones, transacciones, cuentas, Home, presupuesto y reportes.

Si el batch falla, ninguna de las dos entidades debe quedar modificada. Deshacer el pago debe requerir confirmación y anular o eliminar de forma controlada la transacción vinculada.

### 8.4 Recurrencias

Una recurrencia no es una transacción. `RecurringRule` conserva una plantilla y genera ocurrencias pendientes idempotentes.

- Soporta ingreso o gasto, no transferencia en v1.
- Guarda zona horaria del espacio.
- Usa identificadores deterministas por regla y fecha para no duplicar.
- Materializa un horizonte de 90 días al crear/editar y al abrir la app.
- No auto-publica dinero en v1; presenta pendientes para confirmar.
- Al editar una regla, pregunta si cambia solo futuras ocurrencias o también la próxima.
- Al detenerla, conserva el historial ya confirmado.

Para obligaciones, la recurrencia genera `BillOccurrence`. Para ingresos/gastos recurrentes que no sean facturas, genera `RecurringOccurrence` pendiente.

### 8.5 Presupuestos

Presupuesto v1 por mes y categoría, más un presupuesto total opcional.

Campos:

- Periodo mensual.
- Alcance: total o categoría.
- Límite monetario.
- Repetir mensualmente.
- Rollover deshabilitado en v1; puede agregarse después con reglas explícitas.

Indicadores:

- Gastado y restante.
- Progreso porcentual.
- Ritmo esperado según día del periodo.
- Proyección simple: `gasto / días transcurridos * días del mes`.
- Estado: `healthy`, `atRisk`, `exceeded`.

Los cálculos deben excluir transferencias, transacciones pendientes/anuladas y, por defecto, reembolsos no modelados. El selector de presupuesto debe ser una función pura con pruebas de límites, cambio de mes y zonas horarias.

### 8.6 Home accionable

Orden propuesto:

1. Selector de espacio y mes.
2. Saldo en cuentas, agrupado por cuenta; no llamarlo “disponible” hasta calcular compromisos futuros.
3. Flujo del mes: ingresos, gastos, neto y tasa de ahorro, con delta contra el periodo anterior.
4. Obligaciones vencidas y próximas siete jornadas, con acción rápida.
5. Presupuestos en riesgo o excedidos.
6. Meta principal y progreso, si existe.
7. Transacciones recientes en orden descendente.
8. Un máximo de dos insights por reglas transparentes.

Ejemplos de insights permitidos:

- “Transporte está 18 % por encima del ritmo esperado para el día 12”.
- “Tienes 2 obligaciones por COP 180.000 antes del viernes”.
- “El gasto variable bajó frente al mes anterior”.

Cada insight debe enlazar a la vista filtrada que explica el cálculo. No enviar montos, notas, comercios ni categorías sensibles a herramientas de analítica.

### 8.7 Reportes

Filtros compartidos:

- Espacio.
- Periodo: mes, trimestre, año o personalizado.
- Cuenta.
- Categoría.
- Miembro, cuando aplique.
- Estado publicado/pendiente.

Bloques:

- Resumen: ingreso, gasto, neto, tasa de ahorro y comparación anterior.
- Tendencia mensual: barras agrupadas o líneas de ingreso y gasto, más neto.
- Gasto por categoría con lista textual y drill-down.
- Compromisos fijos/recurrentes contra gasto variable.
- Presupuesto planeado contra real.
- Exportar CSV/JSON en una fase posterior.

No apilar ingreso y gasto en una misma barra. Todo gráfico debe incluir alternativa textual accesible y estado sin datos.

### 8.8 Metas de ahorro

Una meta no debe ser un contador independiente que duplique dinero.

- Campos: nombre, monto objetivo, fecha objetivo opcional, cuenta vinculada opcional y color/icono.
- Un aporte se vincula a una transferencia hacia la cuenta de ahorro o a una contribución explícita auditable.
- La eliminación de una meta no elimina transacciones.
- Home muestra una meta prioritaria; la vista completa permite pausar o archivar.

### 8.9 Familia

Introducir `Space` con tipos `personal`, `household` y después `group`.

- Todo usuario recibe un espacio personal al registrarse o migrar.
- Roles: `owner`, `editor`, `viewer`.
- El propietario administra miembros y puede transferir propiedad.
- El editor gestiona cuentas, transacciones, obligaciones, presupuestos y metas.
- El lector solo consulta.
- Cada documento financiero registra `createdBy` y `updatedBy`.
- Opcionalmente una transacción compartida registra `paidByMemberId`.
- Los datos privados permanecen en el espacio personal. No crear “campos privados” dentro de un documento familiar, porque las reglas de Firestore no ocultan campos individuales.

### 8.10 Amigos, splits y liquidaciones

Esta capacidad es P3 y se mantiene separada de presupuestos familiares.

- Un gasto compartido tiene pagador, monto, categoría opcional y participantes.
- Modos de reparto: partes iguales y montos exactos en v1; porcentajes después.
- La suma de splits debe ser exactamente el monto en unidad mínima.
- El balance de una persona se deriva de gastos y liquidaciones, no se edita manualmente.
- “Liquidar” crea un `Settlement`; no altera ni borra el gasto original.
- Debe existir un resumen “A debe a B”, optimizado sin cambiar el total neto por miembro.

## 9. Modelo de dominio objetivo

Los modelos de dominio usan `Date`; los mappers de Firestore convierten a/desde `Timestamp`. Todos los importes usan enteros en unidad mínima. Para COP el exponente es 0; para monedas con centavos es 2.

```ts
type CurrencyCode = string; // validar ISO 4217 en runtime
type SpaceRole = "owner" | "editor" | "viewer";
type SpaceType = "personal" | "household" | "group";
type TransactionType = "income" | "expense" | "transfer";
type TransactionStatus = "pending" | "posted" | "void";

interface Space {
  id: string;
  name: string;
  type: SpaceType;
  baseCurrency: CurrencyCode;
  timezone: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface SpaceMember {
  uid: string;
  role: SpaceRole;
  displayNameSnapshot: string;
  joinedAt: Date;
  invitedBy?: string;
}

interface Account {
  id: string;
  name: string;
  type: "cash" | "checking" | "savings" | "wallet";
  currency: CurrencyCode;
  openingBalanceMinor: number;
  includeInTotal: boolean;
  sortOrder: number;
  color?: string;
  archivedAt?: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface FinanceTransaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  amountMinor: number;
  currency: CurrencyCode;
  occurredAt: Date;
  accountId?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  categoryId?: string;
  payee?: string;
  note?: string;
  costNature?: "fixed" | "variable";
  billOccurrenceId?: string;
  recurringOccurrenceId?: string;
  paidByMemberId?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface Bill {
  id: string;
  name: string;
  defaultAmountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  defaultAccountId?: string | null;
  recurrence: RecurrenceRule | null;
  reminderOffsetsDays: number[];
  timezone: string;
  active: boolean;
  note?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface BillOccurrence {
  id: string;
  billId: string;
  dueAt: Date;
  amountMinor: number;
  status: "scheduled" | "paid" | "skipped";
  paidAt?: Date | null;
  paidFromAccountId?: string | null;
  linkedTransactionId?: string | null;
  notificationIds?: string[];
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface RecurrenceRule {
  frequency: "weekly" | "monthly" | "yearly";
  interval: number;
  weekday?: number;
  dayOfMonth?: number;
  startsAt: Date;
  endsAt?: Date | null;
  count?: number | null;
}

interface Budget {
  id: string;
  periodKey: string; // YYYY-MM en timezone del espacio
  scope: "total" | "category";
  categoryId?: string;
  limitMinor: number;
  currency: CurrencyCode;
  repeatsMonthly: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

interface SavingsGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  currency: CurrencyCode;
  targetDate?: Date | null;
  linkedAccountId?: string | null;
  status: "active" | "paused" | "completed" | "archived";
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}
```

### 9.1 Invariantes obligatorias

- `amountMinor` y todos los límites deben ser enteros seguros mayores que cero.
- `income` y `expense` requieren `accountId` y `categoryId`; no aceptan origen/destino.
- `transfer` requiere cuentas distintas, no acepta categoría y en v1 exige igual moneda.
- La categoría debe corresponder al tipo de transacción.
- Una cuenta o categoría archivada se puede leer en históricos, pero no seleccionar en registros nuevos.
- Un `BillOccurrence` pagado solo puede tener una transacción vinculada.
- Una transacción vinculada a una ocurrencia no puede cambiar de tipo.
- Las fechas de periodo se calculan en la zona horaria del espacio, no con el huso local implícito del dispositivo.
- La moneda del documento debe coincidir con la del espacio en v1.
- Los valores formateados nunca se persisten.

Para las cuentas de activo admitidas en v1, el balance se calcula así:

```text
saldo = saldo inicial
      + ingresos publicados en la cuenta
      - gastos publicados desde la cuenta
      + transferencias recibidas
      - transferencias enviadas
```

Las ocurrencias pendientes, las obligaciones aún no pagadas y las transacciones anuladas no alteran el balance. Pueden alimentar una proyección separada, claramente etiquetada.

## 10. Estructura Firestore propuesta

```text
users/{uid}
users/{uid}/spaceRefs/{spaceId}

spaces/{spaceId}
spaces/{spaceId}/members/{uid}
spaces/{spaceId}/accounts/{accountId}
spaces/{spaceId}/categories/{categoryId}
spaces/{spaceId}/transactions/{transactionId}
spaces/{spaceId}/bills/{billId}
spaces/{spaceId}/billOccurrences/{occurrenceId}
spaces/{spaceId}/recurringRules/{ruleId}
spaces/{spaceId}/recurringOccurrences/{occurrenceId}
spaces/{spaceId}/budgets/{budgetId}
spaces/{spaceId}/goals/{goalId}
spaces/{spaceId}/goalContributions/{contributionId}
spaces/{spaceId}/sharedExpenses/{expenseId}
spaces/{spaceId}/sharedExpenses/{expenseId}/splits/{uid}
spaces/{spaceId}/settlements/{settlementId}

spaceInvites/{inviteId}
migrationRuns/{runId}
```

`spaceRefs` es un índice denormalizado para listar espacios del usuario. La membresía autoritativa está en `spaces/{spaceId}/members/{uid}`. Cualquier backend que acepte una invitación debe actualizar ambos documentos de forma atómica.

### 10.1 Reglas de seguridad

Versionar `firebase.json`, `firestore.rules`, `firestore.indexes.json` y pruebas.

Matriz mínima:

| Recurso | Owner | Editor | Viewer | No miembro |
| --- | --- | --- | --- | --- |
| Leer espacio y finanzas | Sí | Sí | Sí | No |
| Crear/editar finanzas | Sí | Sí | No | No |
| Archivar cuenta/categoría | Sí | Sí | No | No |
| Invitar o retirar miembros | Sí | No | No | No |
| Cambiar roles | Sí, sin quitar último owner | No | No | No |
| Eliminar espacio | Sí, con flujo controlado | No | No | No |

Las reglas deben:

- Comprobar `request.auth != null`.
- Leer la membresía por `spaceId` y verificar rol.
- Impedir que el cliente se otorgue rol owner.
- Validar campos permitidos con `keys().hasOnly(...)`.
- Proteger `createdBy` y timestamps de creación contra cambios.
- Validar tipos, moneda, monto positivo y referencias básicas.
- Restringir invitaciones; no almacenar tokens en texto plano.
- Bloquear lecturas cruzadas aunque el cliente conozca un id.
- Probar create/read/update/delete para cada rol y caso negativo.

La UI no es un límite de seguridad. Las actualizaciones y borrados actuales reciben solo un id; las reglas deben impedir que un usuario modifique el documento de otro incluso si manipula el cliente.

### 10.2 Invitaciones

No buscar usuarios por email desde el cliente. Implementar una función callable o endpoint controlado que:

- Cree token aleatorio, guarde solo su hash, rol, espacio, emisor y expiración.
- Acepte el token una sola vez y de forma idempotente.
- Añada membership y `spaceRef` mediante transacción o batch.
- Impida invitar con rol owner inicialmente.
- Registre auditoría sin copiar datos financieros.

## 11. Arquitectura de aplicación recomendada

```text
src/
  app/ o navigation/
  features/
    accounts/
    transactions/
    bills/
    budgets/
    goals/
    spaces/
    reports/
  domain/
    money/
    finance/
    recurrence/
    sharing/
  data/
    firebase/
      converters/
      repositories/
      queries/
  shared/
    components/
    hooks/
    validation/
    formatting/
```

Decisiones:

- Adoptar `@tanstack/react-query` para datos remotos, estados de mutación, cache e invalidación.
- Mantener Zustand para `activeSpaceId`, periodo seleccionado, tema y preferencias locales.
- Los screens no importan `database` ni llaman `getDocs` directamente.
- Repositorios reciben `spaceId` y `uid`; no dependen silenciosamente de `auth.currentUser` para reglas de dominio.
- Crear converters/mappers con validación runtime, preferentemente Zod. Yup puede permanecer para UX de formularios.
- Crear selectores puros para balances, periodos, presupuestos, dashboard y splits.
- Centralizar `formatMoney`, `parseMoneyInput`, `periodBounds` y conversiones de fecha.
- Elegir una sola fuente de verdad de navegación. Si Expo Router solo sirve de entrada, documentarlo; si se migra, hacerlo en un PR aislado.
- Para tiempo real compartido, encapsular `onSnapshot` en hooks que actualicen React Query y limpien la suscripción.

Claves de query sugeridas:

```ts
["spaces", uid]
["space", spaceId, "accounts"]
["space", spaceId, "transactions", filters]
["space", spaceId, "bills", statusFilter]
["space", spaceId, "budgets", periodKey]
["space", spaceId, "dashboard", periodKey]
```

## 12. Migración de datos v1 a v2

### 12.1 Principios

- Idempotente: repetir no duplica.
- Reversible mediante exportación, no mediante suposiciones.
- Auditable: cada documento conserva `legacyId`, `migratedAt` y `schemaVersion` cuando corresponda.
- Sin inferencias peligrosas: si falta cuenta o recurrencia, marcar como pendiente de completar.
- Primero staging/emulador, luego usuarios internos y finalmente producción.

### 12.2 Mapeo

| Legado | Destino v2 | Regla |
| --- | --- | --- |
| `userId` | Espacio personal y `createdBy` | Crear un espacio personal por uid. |
| Categorías por defecto con id sintético | Categorías persistidas | Resolver por nombre + tipo; guardar ids reales. |
| `Transaction.amount` | `amountMinor` | Para COP actual, redondeo debe ser exacto y reportar valores no enteros. |
| `Transaction.date` | `occurredAt` | Convertir y preservar instante. |
| `type ingreso/gasto` | `income/expense` | Mapeo directo. |
| Sin cuenta | Cuenta “Sin asignar” | Crear una por espacio con saldo inicial 0; todo histórico conserva neto. |
| `paymentMethod` | Campo legado temporal | No derivar una cuenta específica; retirar tras revisión del usuario. |
| `localTypeTransaction` | `costNature` | Mapeo directo. No crear recurrencia. |
| `dayOfMonth/endDate` incompletos | Sin regla automática | Guardar en metadatos de revisión; pedir confirmación. |
| `Payment` | `Bill` no recurrente + `BillOccurrence` | Preservar vencimiento, monto, estado y `legacyId`. |
| `paymentSources` basadas en categorías | `defaultAccountId = null` | No se puede inferir una cuenta; solicitar en primera edición/pago. |
| Varias categorías de Payment | Categoría única o unresolved | Si hay una, mapear; si hay varias, marcar `needsReview`. |

### 12.3 Estrategia de cutover

1. Crear modelos, repositorios y reglas v2 sin cambiar la UI productiva.
2. Crear fixtures representativos y migración en emulador.
3. Implementar `dry-run` que reporte usuarios, documentos, huérfanos, montos no enteros, categorías sin resolver y duplicados.
4. Exportar respaldo antes de cualquier escritura real.
5. Migrar un usuario interno y comparar agregados por mes/categoría.
6. Activar v2 con feature flag para ese usuario.
7. Resto de usuarios internos: **sin migración de datos, cada uno se re-registra** en v2 al recibir el release real (ADR-0012) — no hay ejecución masiva de los scripts de migración ni flujo de "importar mis datos anteriores".
8. Cambiar lectura principal a v2 por usuario, a medida que cada uno complete su re-registro; mantener lectura legado solo durante una ventana definida.
9. Después de dos versiones estables, retirar servicios/colecciones legado mediante otro plan aprobado.

**Corte del release real** (build con el código de PR-04 en adelante, sin el cual el paso 7 no tiene ningún efecto observable): decidido en [ADR-0013](adr/0013-corte-de-release-real-v2-despues-de-pr-10.md) — después de cerrar **PR-10** completo, no antes (Reportes quedaría v1/roto) ni tan tarde como el barrido de calidad de Bloque 4 (ese rigor es para revisión de tienda, no para un release interno). Requiere que PR-10 construya también `ReportsGate` (única pestaña sin split v1/v2 hoy), ver la ficha de S-10.2.

Comprobaciones de reconciliación:

- Conteo de transacciones por usuario y tipo.
- Suma de ingresos y gastos por mes antes/después.
- Conteo y monto de pagos, pagados y pendientes.
- Número de categorías resueltas y huérfanas.
- Cero duplicados por `legacyId`.
- Balance de la cuenta “Sin asignar” igual al neto histórico del usuario.

## 13. Plan de ejecución por PR

Los tamaños son orientativos para una persona. Cada PR debe poder desplegarse o revertirse sin depender de cambios incompletos.

> El desglose de estos PRs en sesiones de trabajo ejecutables está en [SESIONES_POTENCIACION_EASY_EXPENSES.md](SESIONES_POTENCIACION_EASY_EXPENSES.md), que es el documento que se actualiza al cerrar cada sesión.

### PR-00: Contrato de calidad y snapshot

Objetivo: crear red de seguridad sin cambiar producto.

- [ ] Añadir scripts `typecheck`, `lint:ci`, `test:ci`, `test:rules`, `doctor`.
- [ ] Añadir GitHub Actions para instalación limpia, TypeScript, ESLint, Jest y reglas.
- [ ] Corregir las 23 advertencias; configurar `--max-warnings=0`.
- [ ] Añadir tests iniciales de utilidades de fecha/moneda existentes.
- [ ] Versionar arquitectura y decisiones en `docs/adr/`.
- [ ] Documentar variables y entornos; no commitear secretos.

Criterios de aceptación:

- `npm ci`, typecheck, lint y tests pasan en CI.
- `npm test` no usa modo watch en CI.
- Un fallo de test bloquea merge.

### PR-01: Actualización incremental Expo 52 a 57

Objetivo: salir del grafo obsoleto antes de agregar módulos nativos.

- [ ] Actualizar un SDK a la vez: 52→53→54→55→56→57.
- [ ] Crear un commit verificable por salto o checkpoint equivalente.
- [ ] Ejecutar `npx expo install --fix` y `npx expo-doctor` en cada salto.
- [ ] Probar Android, iOS cuando haya entorno y export web si se mantiene soporte web.
- [ ] Validar `react-native-gifted-charts`, Reanimated, Firebase y nueva arquitectura.
- [ ] Repetir `npm audit` y clasificar runtime frente a tooling.
- [ ] No usar `npm audit fix --force` sin revisar cambios mayores.

Criterios de aceptación:

- La app abre y navega en development build Android/iOS.
- Auth email, CRUD existente y gráficos tienen smoke test.
- La auditoría crítica/alta restante tiene ticket, dueño y justificación.

### PR-02: Autenticación, errores y configuración básica

- [ ] Corregir el orden `AppProvider`/`useAuth`.
- [ ] Registrar `onAuthStateChanged` una sola vez y limpiar listener.
- [ ] Paralelizar bootstrap de datos o migrarlo a queries.
- [ ] Exponer errores de carga con reintento; no convertirlos en vacío.
- [ ] Corregir reset de contraseña según flujo real de Firebase.
- [ ] Ocultar Google/Apple hasta que estén implementados.
- [ ] Implementar gestión básica de categorías: listar, editar, archivar.
- [ ] Corregir Home mensual, recientes, etiquetas de formulario y fecha de Payment como hotfix temporal.

Criterios de aceptación:

- Cambiar sesión no deja datos del usuario anterior.
- No existen botones visibles sin acción.
- Offline/error de Firestore se distingue de “sin registros”.

### PR-03: Firebase en repositorio y seguridad v1

- [ ] Añadir `firebase.json`, reglas e índices del esquema actual.
- [ ] Denegar por defecto y validar `userId` en transacciones/categorías/pagos.
- [ ] Tests positivos y negativos para dos usuarios.
- [ ] Añadir App Check primero en modo monitor y luego enforcement por entorno.
- [ ] Preparar proyecto Firebase de staging.

Criterios de aceptación:

- Usuario A no puede leer, actualizar ni borrar documentos de B aunque conozca ids.
- Reglas y consultas funcionan en emulador.
- No se despliega a producción desde este PR sin aprobación.

### PR-04: Dominio Money, Space personal y Accounts

- [ ] Implementar `Money`, format/parse e invariantes.
- [ ] Implementar `Space`, `Member`, `Account` y repositorios.
- [ ] Crear espacio personal y cuenta “Sin asignar”.
- [ ] Añadir selector de espacio aunque solo haya uno.
- [ ] Crear CRUD de cuentas con archivado.
- [ ] Añadir tests de balance y moneda.
- [ ] Adaptar reglas e índices v2.

Criterios de aceptación:

- Los montos persistidos son enteros seguros.
- No se puede archivar sin advertir el efecto; históricos siguen legibles.
- No se suman monedas distintas.

### PR-05: Migración y transacciones v2

- [ ] Implementar script `dry-run`, fixtures y reconciliación.
- [ ] Migrar categorías a ids reales por espacio.
- [ ] Migrar transacciones a cuenta “Sin asignar”.
- [ ] Implementar ingreso, gasto y transferencia.
- [ ] Rediseñar formulario según matriz.
- [ ] Reemplazar lista por `FlatList`, búsqueda, periodo y filtros.
- [ ] Añadir detalle, duplicar y estados pendiente/publicada/anulada.

Criterios de aceptación:

- Agregar una transferencia no cambia el patrimonio total del espacio.
- Los balances por cuenta y total coinciden con fixtures.
- Reconciliación legacy/v2 da diferencias cero o lista explícita aprobada.

### PR-06: Obligaciones v2 y migración de Payments

- [ ] Crear `Bill` y `BillOccurrence`.
- [ ] Migrar cada Payment a obligación no recurrente.
- [ ] Nueva lista por vencidas, próximas, futuras, pagadas y omitidas.
- [ ] Nuevo formulario con cuenta, categoría, vencimiento y recordatorios.
- [ ] Batch “Marcar pagado” con transacción vinculada.
- [ ] Acción deshacer con confirmación.
- [ ] Eliminar conexiones muertas del módulo anterior.

Criterios de aceptación:

- Marcar pagado actualiza obligación, transacciones, balance y presupuesto una sola vez.
- Repetir la acción no duplica el gasto.
- Editar nombre/nota no reabre una obligación pagada.

### PR-07: Recurrencias y notificaciones

- [x] Implementar `RecurringRule` y ocurrencias idempotentes. (S-07.1)
- [x] Materializar horizonte de 90 días. (S-07.1)
- [x] Instalar/configurar `expo-notifications` compatible con SDK objetivo. (S-07.3)
- [x] Solicitar permiso en contexto, no al primer lanzamiento sin explicación. (S-07.3/U-07.1)
- [x] Programar, reprogramar y cancelar alertas. (S-07.4)
- [x] Guardar ids de notificación y reconciliar al abrir app. (S-07.4)
- [x] Mostrar estado de permisos y ruta a ajustes. (S-07.3/U-07.1)

Criterios de aceptación:

- Cambiar vencimiento cancela la alerta anterior y crea la nueva.
- Denegar permisos no impide usar obligaciones.
- Una regla ejecutada varias veces no duplica ocurrencias.
- Prueba en development build; no depender de Expo Go para push remoto.

### PR-08: Presupuestos

- [ ] Crear modelo, repositorio y reglas.
- [ ] Formulario mensual total/categoría.
- [ ] Progreso, ritmo, proyección y estados.
- [ ] Drill-down a transacciones filtradas.
- [ ] Tests de cambio de mes, zona horaria, cero ingresos y anulaciones.

Criterios de aceptación:

- El monto real coincide con suma filtrada de gastos publicados.
- Transferencias no afectan presupuesto.
- No se permite duplicar presupuesto para misma clave de periodo/alcance.

### PR-09: Home accionable

- [ ] Crear selector puro `buildDashboard`.
- [ ] Implementar layout objetivo con componentes reutilizables.
- [ ] Incluir saldo en cuentas, flujo, obligaciones, presupuestos, meta y recientes.
- [ ] Implementar máximo dos insights deterministas con navegación contextual.
- [ ] Diseñar skeleton, error, vacío, offline y refresh.
- [ ] Añadir etiquetas accesibles y texto alternativo de métricas.

Criterios de aceptación:

- Todas las cifras se derivan de un periodo y espacio explícitos.
- No se presenta ingreso histórico menos gasto como saldo bancario.
- Cada alerta/insight conduce al detalle verificable.

### PR-10: Reportes y metas

- [ ] Reemplazar “presupuesto” falso por presupuesto real.
- [ ] Periodo y filtros compartidos.
- [ ] Tendencia no apilada, comparación anterior y drill-down.
- [ ] Crear metas y aportes vinculados.
- [ ] Exportación CSV básica opcional tras estabilizar el modelo.

Criterios de aceptación:

- Tablas y gráficos muestran los mismos totales.
- Cada gráfico tiene resumen textual.
- El aporte a una meta no duplica el saldo de una cuenta.

### PR-11: Espacios familiares

- [ ] Roles y reglas por membresía.
- [ ] Backend de invitaciones con expiración e idempotencia.
- [ ] Selector de espacio completo.
- [ ] Gestión de miembros y transferencia de propiedad.
- [ ] Autor/pagador visible en transacciones compartidas.
- [ ] Notificaciones por preferencia de cada miembro.

Criterios de aceptación:

- Viewer no puede escribir ni elevase de rol.
- Editor no puede gestionar propietarios.
- Para salir de un Hogar con otros miembros, el único propietario debe transferir primero la propiedad al miembro activo con más antigüedad en ese Hogar, según `joinedAt`. La salida queda bloqueada hasta que se complete la transferencia.
- La transferencia requiere la confirmación explícita del propietario actual y se completa sin aceptación del sucesor. Al confirmar, el servidor vuelve a comprobar la propiedad del solicitante y que el miembro mostrado siga siendo el sucesor elegible. Si cambió el sucesor, se muestra el nuevo candidato y se pide otra confirmación.
- La transferencia actualiza `ownerId`, los roles afectados en `members` y sus `spaceRefs` en una sola transacción. Si falla, el propietario actual conserva su rol y la salida sigue bloqueada.
- Salir de un espacio no borra su historia.
- No se filtran datos del espacio personal al familiar.

### PR-12: Gastos entre amigos

- [ ] Modelo `SharedExpense`, splits y settlements.
- [ ] Reparto igual y exacto con suma cerrada.
- [ ] Balances derivados y simplificación de deudas probada.
- [ ] Liquidar sin alterar gastos originales.
- [ ] Reglas para participantes y roles del grupo.

Criterios de aceptación:

- La suma neta de balances de miembros es cero.
- No se puede liquidar más de la deuda vigente sin confirmación/ajuste explícito.
- Editar un gasto recalcula splits de forma atómica.

### PR-13: Preparación de tiendas

- [ ] `ios.bundleIdentifier`, scheme único, package ids finales y versionado.
- [ ] EAS development/preview/production profiles verificados.
- [ ] Eliminación de cuenta y datos con reautenticación.
- [ ] URL web de eliminación para Google Play.
- [ ] Política de privacidad, términos, soporte y Data Safety/App Privacy.
- [ ] Copy sin promesas financieras ni afirmaciones de seguridad no demostradas.
- [ ] Sentry/crash reporting sin PII financiera y analítica mínima.
- [ ] Accesibilidad, localización, tamaños de pantalla y tablet según soporte real.
- [ ] Maestro E2E para auth, CRUD, pago, presupuesto y espacio.
- [ ] Builds release, TestFlight/internal testing y checklist de revisión.

Criterios de aceptación:

- Usuario puede iniciar eliminación dentro de la app y se borran datos asociados según política.
- No hay botones rotos, contenido placeholder ni permisos sin explicación.
- Privacy/Data Safety coincide con SDKs y telemetría reales.
- Builds firmados pasan smoke tests en dispositivo físico.

## 14. Pruebas requeridas

### 14.1 Unitarias

- Parseo/formato de COP, USD y límites de entero seguro.
- Balance de cuentas con ingreso, gasto, transferencia y anulación.
- Límites de periodo en zona horaria del espacio.
- Tasa de ahorro y división por cero.
- Ritmo y proyección de presupuesto.
- Generación idempotente de recurrencias, días 28/29/30/31 y fin de año.
- Estado de obligaciones y transiciones inválidas.
- Splits y suma cero de balances.
- Migración y reconciliación de fixtures legado.

### 14.2 Integración con emulador

- CRUD de cada repositorio.
- Batch de pago de obligación.
- Dos usuarios y tres roles.
- Queries que satisfacen reglas.
- Aceptación concurrente de invitación.
- Intentos de acceso cruzado y escalamiento de rol.

### 14.3 Componentes

- Formularios con campos condicionales.
- Estados carga, error, vacío, offline y éxito.
- Acciones deshabilitadas durante mutación.
- Navegación de drill-down con filtros correctos.
- Accesibilidad de inputs, botones, menús, charts y mensajes.

### 14.4 E2E

1. Registro/verificación/login.
2. Crear cuenta y transacción.
3. Transferir entre cuentas y verificar total.
4. Crear obligación, marcar pagada y verificar gasto.
5. Crear presupuesto y excederlo.
6. Invitar miembro y verificar permisos.
7. Solicitar exportación y eliminación de cuenta.

## 15. Rendimiento y coste Firestore

- Paginar transacciones; no descargar todo el histórico para cada pantalla.
- Usar rangos por `occurredAt` y filtros que tengan índices compuestos versionados.
- Evitar recalcular dashboards mediante múltiples recorridos en cada render.
- Empezar con selectores locales para datasets pequeños; medir antes de añadir agregados persistidos.
- Para espacios grandes, considerar documentos agregados por mes actualizados por backend, nunca confiar en agregados editables libremente por cliente.
- Mantener subscripciones solo para la pantalla activa y limpiar listeners.
- Usar ids estables, no índices de array en listas.
- Virtualizar listas y memorizar filas.

## 16. Privacidad, seguridad y observabilidad

- Firebase config de cliente no sustituye reglas. App Check complementa, no reemplaza autenticación/autorización.
- No registrar montos, notas, comercios, emails ni ids de documentos en analytics/crash breadcrumbs.
- Definir retención, exportación y borrado de datos.
- La eliminación de Firebase Auth por sí sola no borra Firestore; implementar cascada segura en backend.
- Si el owner elimina un espacio compartido, exigir confirmación reforzada y ofrecer transferencia de propiedad.
- Usar soft-delete/`void` para registros financieros donde se requiera historial; el borrado de cuenta solicitado por el usuario sí debe cumplir la política de eliminación.
- Añadir bloqueo biométrico local solo como mejora posterior; no confundirlo con cifrado extremo a extremo.
- Revisar dependencias en cada release y fijar actualizaciones automatizadas con PRs revisables.
- Definir alertas de errores por tasa, no por contenido financiero.

## 17. Accesibilidad y calidad móvil

- `accessibilityRole`, label y hint en acciones icon-only, FAB, menús y tabs.
- Áreas táctiles mínimas y soporte de escalado de fuente.
- No depender solo de verde/rojo; añadir texto, signo e icono.
- Resumen textual para gráficos y orden de lectura lógico.
- Teclado, foco, errores inline y scroll al primer error.
- Fechas, moneda y separadores mediante `Intl`, no concatenaciones manuales.
- Probar tema claro/oscuro si `userInterfaceStyle: automatic` continúa activo; hoy la paleta parece diseñada principalmente para oscuro.
- Revisar tablet o desactivar `supportsTablet` hasta que haya layouts probados.

## 18. Riesgos y mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| Migración altera montos | Media | Muy alto | Unidad mínima, dry-run, backup y reconciliación exacta. |
| Reglas bloquean queries válidas | Media | Alto | Emulador, tests por rol y staging. |
| Reglas permiten acceso cruzado | Baja/Media | Muy alto | Deny-by-default, pruebas negativas y revisión independiente. |
| Upgrade Expo rompe charts/auth | Media | Alto | Un SDK por vez, development builds y smoke tests. |
| Notificaciones duplicadas | Media | Medio | Ids persistidos, reconciliación e idempotencia. |
| Obligación pagada duplica gasto | Media | Muy alto | Batch atómico y constraint de vínculo único. |
| Home muestra total falso por monedas | Media futura | Alto | Una moneda por espacio en v1. |
| Funciones familiares filtran datos personales | Baja/Media | Muy alto | Espacios separados; no privacidad por campo. |
| Scope se vuelve inmanejable | Alto | Alto | Respetar P0–P3 y no iniciar amigos antes de familia estable. |
| Figma e implementación divergen | Alta | Medio | Compuerta visual por PR y decisión explícita de fuente de verdad. |

## 19. Métricas de éxito del producto

Medir sin capturar contenido financiero sensible:

- Porcentaje de usuarios que crean al menos una cuenta.
- Porcentaje que registra tres o más transacciones en siete días.
- Usuarios que crean una obligación y la marcan pagada.
- Usuarios con un presupuesto activo al segundo mes.
- Tasa de retorno semanal y mensual.
- Tiempo hasta primera acción útil.
- Errores por mutación y sesiones con carga fallida.
- Conversión de invitación a miembro para espacios compartidos.

No enviar montos, nombres de transacción, categorías personalizadas, notas ni saldos.

## 20. Definición global de terminado

Una funcionalidad solo está terminada cuando:

- Tiene modelo e invariantes documentados.
- Repositorio y rules impiden acceso inválido.
- Tiene estados carga, vacío, error, offline y éxito.
- Tiene unit tests, integración cuando corresponda y smoke E2E del camino principal.
- Sus mutaciones son idempotentes o están protegidas contra doble tap.
- Funciona con lectores de pantalla y texto ampliado razonable.
- No filtra datos financieros a logs o analítica.
- Incluye migración/reconciliación si toca datos existentes.
- Tiene capturas comparadas con Figma o una desviación aprobada.
- TypeScript, lint, tests, doctor y build pasan.

## 21. Checklist inmediato de arranque

- [ ] Crear branch desde `origin/DEV`.
- [ ] Confirmar commit actual y leer plan previo.
- [ ] Abrir PR-00 sin cambios funcionales.
- [ ] Corregir warnings de hooks antes de refactors.
- [ ] Añadir primeras pruebas puras de Home y reportes que reproduzcan bugs actuales.
- [ ] Crear staging y versionar reglas actuales.
- [ ] Obtener acceso Figma por plugin o nodos/capturas de Home, Transacciones, Pagos y Reportes.
- [ ] Aprobar ADR de Money, Accounts, Space y Firestore antes de PR-04.
- [ ] No empezar Home nuevo hasta que Accounts, Bills y Budget existan.

## 22. Prompt de ejecución para otro agente

```text
Trabaja en Easy Expenses sobre origin/DEV. Lee por completo
PLAN_POTENCIACION_EASY_EXPENSES_DEV.md y plan-easyExpenses.prompt.md.

Ejecuta únicamente el siguiente PR no completado del plan. Antes de editar:
1) confirma HEAD y cambios locales;
2) inspecciona los archivos afectados;
3) escribe o actualiza pruebas que fallen por el problema;
4) presenta cualquier decisión de modelo que contradiga el documento.

No despliegues Firebase, no ejecutes migraciones reales, no borres datos y no
uses credenciales nuevas sin autorización explícita. Usa emuladores y staging.
Mantén los cambios acotados al PR, preserva trabajo existente y no combines
actualización de Expo con rediseños funcionales.

Al terminar ejecuta typecheck, lint con cero warnings, tests, Expo Doctor y el
smoke test aplicable. Entrega resumen, archivos modificados, pruebas, riesgos,
migración/rollback y capturas. Marca el checklist del PR solo después de validar
los criterios de aceptación.
```

## 23. Fuentes oficiales consultadas

- Expo, actualización incremental de SDK: <https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/>
- Expo, proyecto actual con SDK 57: <https://docs.expo.dev/get-started/create-a-project/>
- Expo, notificaciones: <https://docs.expo.dev/versions/latest/sdk/notifications/>
- Expo, nueva arquitectura: <https://docs.expo.dev/guides/new-architecture/>
- Firebase, pruebas de reglas en emulador: <https://firebase.google.com/docs/firestore/security/test-rules-emulator>
- Firebase, reglas de Firestore: <https://firebase.google.com/docs/firestore/security/get-started>
- Firebase, control de acceso por roles: <https://firebase.google.com/docs/firestore/solutions/role-based-access>
- Firebase, transacciones y batch writes: <https://firebase.google.com/docs/firestore/manage-data/transactions>
- Firebase, App Check: <https://firebase.google.com/docs/app-check>
- Google Play, eliminación de cuenta: <https://support.google.com/googleplay/android-developer/answer/13327111?hl=en>
- Google Play, Data Safety: <https://support.google.com/googleplay/android-developer/answer/10787469?hl=en>
- Apple, App Review Guidelines: <https://developer.apple.com/app-store/review/guidelines/>
- Apple, eliminación de cuenta en la app: <https://developer.apple.com/support/offering-account-deletion-in-your-app/>

## 24. Conclusión

Easy Expenses debe evolucionar de “registro y visualización” a “planificación y acción”. El orden correcto no es gráficos → familia → tiendas. Es integridad y seguridad → cuentas → obligaciones/recurrencias → presupuestos → Home/reportes → familia → amigos → publicación.

Con esa secuencia, cada módulo nuevo aprovecha los anteriores: una obligación pagada crea un gasto; el gasto mueve una cuenta; la cuenta actualiza el saldo; el gasto consume presupuesto; Home alerta; Reportes explican; el espacio determina quién puede verlo o editarlo. Esa coherencia es la diferencia entre una app con muchas pantallas y un producto financiero confiable.
