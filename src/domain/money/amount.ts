// ADR-0003 (S-04.0): aclara la invariante ">0" del plan §9.1, que en
// sentido literal choca con la cuenta "Sin asignar" del plan §12.2 (nace
// con saldo inicial 0). Dos invariantes distintas:
//   - isSafeAmountMinor: monto de movimiento o límite (transacción,
//     presupuesto, factura, meta) — entero seguro, estrictamente > 0.
//   - isSafeBalanceMinor: saldo de cuenta — entero seguro, >= 0. Nunca
//     negativo porque v1 no admite cuentas de pasivo (ADR-0004).

export const isSafeAmountMinor = (value: number): boolean =>
  Number.isSafeInteger(value) && value > 0;

export const isSafeBalanceMinor = (value: number): boolean =>
  Number.isSafeInteger(value) && value >= 0;
