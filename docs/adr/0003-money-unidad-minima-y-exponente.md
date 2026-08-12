# ADR-0003: Dinero como entero en unidad mínima (`amountMinor`); exponente por moneda

- **Estado**: aceptada
- **Fecha**: 2026-08-12
- **Sesión**: S-04.0

## Contexto

`PLAN_POTENCIACION_EASY_EXPENSES_DEV.md` §9 ya fija la representación: *"Los
modelos de dominio usan `Date`; los mappers de Firestore convierten a/desde
`Timestamp`. Todos los importes usan enteros en unidad mínima. Para COP el
exponente es 0; para monedas con centavos es 2."* §9.1 añade la invariante:
*"`amountMinor` y todos los límites deben ser enteros seguros mayores que
cero... Los valores formateados nunca se persisten."* La tabla de deuda del
§5 ya diagnostica el síntoma actual: *"Moneda: Store inicia en COP, UI
concatena COP y el selector está deshabilitado... La moneda funciona como
formato, no como dato financiero."*

Estado real del código (2026-08-12), auditado antes de escribir esta ADR:

- [`src/models/Transaction.ts:4`](../../src/models/Transaction.ts) y
  [`src/models/Payment.ts:4`](../../src/models/Payment.ts) declaran
  `amount: number` — un float sin ninguna garantía de unidad mínima.
- [`src/utils/index.ts:35-55`](../../src/utils/index.ts) contiene
  `transformToCurrency`/`currencyStringToNumber`: formatean/parsean con
  `Intl.NumberFormat` pero con `currency: "COP"` **hardcodeado dentro de la
  función**, no parametrizado. No existe ningún tipo `Money` ni manejo de
  exponente distinto de cero en ningún punto del código.
- [`src/screens/Configuration/index.tsx:18,81-93`](../../src/screens/Configuration/index.tsx)
  ofrece un selector COP/USD/EUR **deshabilitado**, con
  `helperText="Todavía no se puede cambiar; se definirá por espacio en una
  próxima actualización."` — confirma que la moneda es hoy puramente visual.

Esta ADR fija la representación destino que implementa S-04.1. No migra
`Transaction`/`Payment`/`Category`: esas colecciones legado conservan su
`amount: number` hasta que su propia sesión de PR-05/PR-06 las migre (plan
§12).

## Decisión

- Todo monto de dominio v2 se representa como entero en unidad mínima:
  campo `amountMinor: number`, entero seguro (`Number.isSafeInteger`).
  Nunca un float con decimales de moneda.
- El exponente (posiciones decimales de la unidad mínima) se determina por
  el `CurrencyCode` (ISO 4217) mediante una tabla de exponentes en
  `domain/money/`, no inferido de la configuración del dispositivo. V1 solo
  necesita cubrir las monedas ya ofrecidas en Configuración (COP = 0,
  USD = 2, EUR = 2); la tabla es extensible sin tocar el resto del dominio.
- Un `Space` opera con una única `baseCurrency`. Todo `Account`,
  `FinanceTransaction`, `Budget` y demás documento financiero del espacio
  hereda esa moneda (§9.1: *"La moneda del documento debe coincidir con la
  del espacio en v1"*). La conversión multimoneda queda aplazada
  explícitamente (plan §7.2: *"sin tasas históricas, sumar monedas produce
  cifras falsas"*): no se suman ni convierten monedas distintas en v1; un
  usuario que necesite otra moneda crea otro espacio.
- `formatMoney(amountMinor, currency)` y `parseMoneyInput(rawInput,
  currency)` (S-04.1) son la única puerta de entrada/salida entre el
  entero persistido y el texto mostrado/capturado, vía `Intl.NumberFormat`
  parametrizado por el exponente de la moneda. Ninguna pantalla nueva
  formatea moneda por concatenación de string.
- **Aclaración de la invariante ">0" del plan §9.1** (decisión propia de
  esta ADR, no texto literal del plan): la cota "entero seguro mayor que
  cero" aplica a montos que representan un **movimiento o un límite**
  (`FinanceTransaction.amountMinor`, `Budget.limitMinor`,
  `Bill.defaultAmountMinor`, `SavingsGoal.targetAmountMinor`). No aplica a
  **saldos**, que son no negativos pero pueden ser cero
  (`Account.openingBalanceMinor` y el saldo derivado de una cuenta) — el
  propio plan ejemplifica esto en §12.2 con la cuenta "Sin asignar" creada
  con *"saldo inicial 0"*. Se resuelve la aparente contradicción con dos
  invariantes distintas: `amountMinor > 0` para movimiento/límite,
  `saldo >= 0` para cuentas. V1 no admite cuentas de pasivo (ver
  [[0004-accounts-v1-tipos-activo-sin-tarjetas]]), así que un saldo
  negativo no es válido en ningún punto del ciclo de vida de una cuenta v1.

## Consecuencias

- S-04.1 implementa `Money`/`formatMoney`/`parseMoneyInput` bajo
  `domain/money/` con esta representación; sus pruebas cubren COP y USD,
  límites de entero seguro, rechazo de cero/negativo/no-entero para montos
  de movimiento, y aceptación de cero para saldos.
- Las pantallas legado (Transacciones, Pagos) siguen usando
  `transformToCurrency`/`currencyStringToNumber` con `amount: number` hasta
  que su propia sesión de PR-05/PR-06 las migre; esta ADR no las toca ni
  las declara obsoletas todavía.
- El selector de moneda de Configuración permanece deshabilitado hasta
  S-04.3 ([[0005-space-tipos-roles-y-moneda-base]]), que es quien fija
  `baseCurrency` real; esta ADR no lo habilita.
- Fuera de alcance: tasas de cambio, conversión histórica, y cualquier
  operación que sume montos de dos `CurrencyCode` distintos.

## Alternativas consideradas

- **Guardar el monto como float con redondeo en cada operación.**
  Descartado: es la causa clásica de errores de precisión acumulados en
  cálculos financieros (presupuestos, balances) y el plan ya lo prohíbe
  explícitamente en §9 y §9.1.
- **Forzar dos decimales para toda moneda.** Descartado: COP no tiene
  decimales de uso corriente; forzar exponente 2 falsearía la unidad
  mínima real de la moneda base más usada hoy en la app.
