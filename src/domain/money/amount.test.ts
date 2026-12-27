import { isSafeAmountMinor, isSafeBalanceMinor } from "./amount";

// ADR-0003: dos invariantes distintas para no chocar con la contradicción
// literal del plan (§9.1 "amountMinor > 0" vs. §12.2 cuenta "Sin asignar"
// con saldo inicial 0). isSafeAmountMinor es para movimiento/límite
// (transacción, presupuesto, factura, meta): estrictamente > 0.
// isSafeBalanceMinor es para saldo de cuenta: >= 0, nunca negativo porque
// v1 no admite cuentas de pasivo.
describe("isSafeAmountMinor — monto de movimiento o límite", () => {
  it("acepta enteros positivos", () => {
    expect(isSafeAmountMinor(1)).toBe(true);
    expect(isSafeAmountMinor(150000)).toBe(true);
    expect(isSafeAmountMinor(Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  it("rechaza cero", () => {
    expect(isSafeAmountMinor(0)).toBe(false);
  });

  it("rechaza negativos", () => {
    expect(isSafeAmountMinor(-1)).toBe(false);
    expect(isSafeAmountMinor(-150000)).toBe(false);
  });

  it("rechaza no enteros", () => {
    expect(isSafeAmountMinor(1.5)).toBe(false);
  });

  it("rechaza enteros fuera del rango seguro", () => {
    expect(isSafeAmountMinor(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
  });

  it("rechaza NaN e Infinity", () => {
    expect(isSafeAmountMinor(NaN)).toBe(false);
    expect(isSafeAmountMinor(Infinity)).toBe(false);
    expect(isSafeAmountMinor(-Infinity)).toBe(false);
  });
});

describe("isSafeBalanceMinor — saldo de cuenta (plan §12.2: 'Sin asignar' nace en 0)", () => {
  it("acepta cero", () => {
    expect(isSafeBalanceMinor(0)).toBe(true);
  });

  it("acepta enteros positivos", () => {
    expect(isSafeBalanceMinor(150000)).toBe(true);
  });

  it("rechaza negativos: v1 no tiene cuentas de pasivo", () => {
    expect(isSafeBalanceMinor(-1)).toBe(false);
  });

  it("rechaza no enteros", () => {
    expect(isSafeBalanceMinor(1.5)).toBe(false);
  });

  it("rechaza enteros fuera del rango seguro", () => {
    expect(isSafeBalanceMinor(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
  });
});
