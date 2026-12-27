# ADR-0004: Cuentas v1 limitadas a activos líquidos; tarjetas de crédito aplazadas

- **Estado**: aceptada
- **Fecha**: 2026-08-12
- **Sesión**: S-04.0

## Contexto

Plan §8.1 (vista `Accounts`) fija: *"V1 solo admite cuentas de activo y la
moneda base del espacio. Tarjetas de crédito se aplazan hasta implementar
semántica de pasivo, ciclo de corte, fecha de pago y abonos."* §9 declara el
modelo `Account` con `type: "cash" | "checking" | "savings" | "wallet"`,
`currency`, `openingBalanceMinor`, `includeInTotal`, `sortOrder`,
`archivedAt`. §12.2 (mapeo de migración) fija: *"Sin cuenta → Cuenta 'Sin
asignar': crear una por espacio con saldo inicial 0; todo histórico
conserva neto"* y *"`paymentSources` basadas en categorías → `defaultAccountId
= null`: no se puede inferir una cuenta; solicitar en primera
edición/pago."*

Estado real del código (2026-08-12): no existe ningún modelo `Account` hoy.
Lo más cercano es un bug confirmado en Pagos —
[`src/screens/Payments/index.tsx:229-236`](../../src/screens/Payments/index.tsx)
puebla el campo "Fuente de pago" con `categories.filter(c => c.type ===
"Ingreso")`, es decir, categorías de ingreso, no cuentas reales. La
validación (`:203-206`) solo exige `min(1)`, sin integridad referencial a
ninguna entidad de cuenta. Esto confirma el hallazgo §6.2 del plan.

## Decisión

- V1 admite exactamente cuatro tipos de cuenta de activo: `cash`,
  `checking`, `savings`, `wallet`. Ningún otro tipo (crédito, préstamo,
  inversión) se acepta en formulario ni en reglas hasta que exista
  semántica de pasivo — explícitamente fuera de v1 por plan §8.1.
- La moneda de una cuenta es siempre `space.baseCurrency`
  ([[0003-money-unidad-minima-y-exponente]]); no hay campo de moneda
  editable por cuenta en v1. El modelo declara `currency: CurrencyCode`
  porque así lo fija el plan §9, pero se asigna igual a la del espacio al
  crear y se valida que coincida; no se ofrece elegir otra moneda por
  cuenta.
- Cada espacio recibe automáticamente una cuenta "Sin asignar"
  (`openingBalanceMinor: 0`, `includeInTotal: true`) al crearse, como
  destino neutro para histórico migrado que no pueda resolver una cuenta
  real (plan §12.2). Esta cuenta puede archivarse pero no eliminarse
  mientras existan transacciones que la referencien.
- Una cuenta se archiva (`archivedAt`), nunca se elimina, si tiene alguna
  transacción o referencia; una cuenta archivada sigue siendo legible en
  históricos pero no seleccionable en registros nuevos (criterio de cierre
  de S-04.4).
- El bug confirmado de Pagos (fuente de pago = categorías de ingreso) se
  resuelve migrando `Payment`/`Bill.defaultAccountId` para referenciar un
  `Account` real. Esta ADR fija el modelo de destino; la migración del dato
  ocurre en PR-06 (S-06.x), no aquí.

## Consecuencias

- S-04.4 implementa el CRUD de `Account` y la creación automática de "Sin
  asignar" por espacio. Depende de que `Space` ya exista (S-04.3,
  [[0005-space-tipos-roles-y-moneda-base]]).
- El formulario de cuentas no ofrece selector de moneda (siempre la del
  espacio) ni tipo de pasivo.
- Queda documentado pero no resuelto en esta ADR: cuándo/cómo se introduce
  un tipo `credit` (pasivo). Es candidato a una ADR nueva cuando se
  priorice, no una extensión silenciosa del enum actual.

## Alternativas consideradas

- **Permitir moneda por cuenta distinta a la del espacio.** Descartado por
  la misma razón que [[0003-money-unidad-minima-y-exponente]]: v1 no
  soporta multi-moneda, ni siquiera a nivel de cuenta individual, para no
  reabrir el problema en otro nivel de detalle.
- **Incluir tarjetas de crédito ya en v1 con saldo negativo simple.**
  Descartado: un saldo negativo sin ciclo de corte, fecha de pago ni abono
  modelado da una cifra sin significado operativo real y contradice la
  exclusión explícita del plan §8.1.
