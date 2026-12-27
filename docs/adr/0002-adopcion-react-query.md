# ADR-0002: Adoptar React Query para datos remotos; Zustand queda para estado local

- **Estado**: aceptada (decisión de diseño ya fijada por el plan; implementación
  pendiente de S-04.2)
- **Fecha**: 2026-08-10
- **Sesión**: S-00.5

## Contexto

`PLAN_POTENCIACION_EASY_EXPENSES_DEV.md` §5 (tabla de deuda, fila "Estado") ya
diagnostica el problema: *"Zustand 5 mezcla preferencias, colecciones remotas y
acciones asíncronas. Los errores se registran en consola y pueden terminar
mostrándose como 'sin datos'."* El mismo documento §2 fija como regla general:
*"Zustand debe quedar limitado a estado local o preferencias. El estado remoto de
Firestore debe exponer `loading`, `error`, reintento e invalidación de forma
explícita."* Y §11 (esqueleto de arquitectura, decisiones) ya declara: *"Adoptar
`@tanstack/react-query` para datos remotos, estados de mutación, cache e
invalidación"* y *"Mantener Zustand para `activeSpaceId`, periodo seleccionado,
tema y preferencias locales."*

Es decir: **esta decisión ya está tomada por el plan técnico**, que es la fuente
de verdad de dominio (regla del §1 de este documento de sesiones). Esta ADR no
abre la discusión de nuevo — la registra formalmente para que quede trazable con
fecha y estado, tal como pide el cierre de S-00.5, y sirva de referencia citable
para S-04.2 (que es quien la implementa: esqueleto de `features/`, `domain/`,
`data/firebase/`, `shared/`, provider de React Query, claves de query y política
de invalidación) sin tener que releer el plan completo.

Estado actual del código (2026-08-10), confirmado antes de escribir esta ADR:
`@tanstack/react-query` **no está instalado** (no aparece en
[`package.json`](../../package.json)); todas las colecciones remotas
(`transactions`, `categories`, `payments`) se cargan hoy vía Zustand
(`store/index.ts`) con `useStore.getState()`/`useStore((state) => state)`, sin
`loading`/`error`/reintento estandarizados por módulo — exactamente el síntoma
que S-02.2 va a mitigar de forma acotada antes de que React Query exista.

## Decisión

Se adopta `@tanstack/react-query` como capa exclusiva de acceso a datos remotos
(Firestore): fetching, cache, invalidación y estados de mutación
(`loading`/`error`/`isPending`/reintento). Zustand se reduce a estado
verdaderamente local y sin persistencia remota: `activeSpaceId`, periodo
seleccionado, tema y preferencias de UI. Ninguna pantalla llama a
`getDocs`/`onSnapshot` directamente ni importa `database`: pasa por repositorios
(`data/firebase/repositories/`) consumidos a través de hooks de React Query.

La implementación de esta decisión (instalar la dependencia, crear el provider,
migrar el primer módulo end-to-end) es el alcance de **S-04.2**, no de esta
sesión. Esta ADR fija el destino; S-04.2 lo construye.

## Consecuencias

- S-04.2 no necesita justificar la elección de React Query frente a otras
  alternativas (SWR, RTK Query, Apollo) — ya está decidida aquí y en el plan;
  solo ejecuta.
- Hasta que S-04.2 aterrice, el patrón `useStore.getState()` para acciones
  imperativas (introducido en S-00.2 para no romper dependencias de hooks) sigue
  siendo la forma correcta de tocar el store — no se anticipa React Query antes
  de tener el esqueleto de `data/firebase/` que le da repositorios reales que
  consumir.
- Cuando S-04.2 migre el primer módulo (categorías, según su propia ficha), debe
  volver a esta ADR para las claves de query sugeridas por el plan §11
  (`["spaces", uid]`, `["space", spaceId, "accounts"]`, etc.) en vez de inventar
  una convención distinta.
- Riesgo aceptado explícitamente: durante todo el Bloque 0 y buena parte del
  Bloque 1 (hasta S-04.2), el síntoma diagnosticado en el plan (§5) sigue
  presente. S-02.2 lo mitiga de forma acotada (paralelizar carga, exponer
  loading/error/reintento) sin adelantar la arquitectura completa de React Query,
  que sería mezclar el alcance de dos PRs distintos.

## Alternativas consideradas

Ninguna evaluada en esta sesión: la elección de biblioteca ya viene decidida por
el plan técnico antes de esta ADR. Si en el futuro se quisiera reabrir la
decisión, corresponde una ADR nueva que reemplace explícitamente a esta
(`ADR-0002`), no una edición silenciosa.
