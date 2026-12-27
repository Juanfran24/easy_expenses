import { GoalCandidate, assertValidGoalStatusTransition, validateGoalContributionInvariants, validateGoalInvariants } from "./goalInvariants";

const goal = (overrides: Partial<GoalCandidate> = {}): GoalCandidate => ({
  name: "Viaje",
  targetAmountMinor: 500_000,
  currency: "COP",
  icon: "flight",
  color: "#37CAA0",
  ...overrides,
});
const space = { baseCurrency: "COP" as const };

describe("validateGoalInvariants", () => {
  it("acepta una meta válida sin cuenta", () => {
    expect(() => validateGoalInvariants(goal(), { space })).not.toThrow();
  });
  it("rechaza un nombre vacío", () => {
    expect(() => validateGoalInvariants(goal({ name: "  " }), { space })).toThrow(/nombre/);
  });
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])("rechaza monto inválido: %s", (targetAmountMinor) => {
    expect(() => validateGoalInvariants(goal({ targetAmountMinor }), { space })).toThrow(/Monto objetivo inválido/);
  });
  it("rechaza moneda distinta", () => {
    expect(() => validateGoalInvariants(goal({ currency: "USD" }), { space })).toThrow(/Moneda inválida/);
  });
  it("rechaza icono vacío", () => {
    expect(() => validateGoalInvariants(goal({ icon: " " }), { space })).toThrow(/ícono/);
  });
  it("rechaza color vacío", () => {
    expect(() => validateGoalInvariants(goal({ color: " " }), { space })).toThrow(/color/);
  });
  it("rechaza una cuenta no resuelta", () => {
    expect(() => validateGoalInvariants(goal({ linkedAccountId: "acc-1" }), { space, linkedAccount: null })).toThrow(/Cuenta no resuelta/);
  });
  it("rechaza una cuenta archivada en selección nueva", () => {
    expect(() => validateGoalInvariants(goal({ linkedAccountId: "acc-1" }), { space, linkedAccount: { archivedAt: new Date() } })).toThrow(/archivada/);
  });
  it("conserva una cuenta archivada que no cambió", () => {
    expect(() => validateGoalInvariants(goal({ linkedAccountId: "acc-1" }), { space, linkedAccount: { archivedAt: new Date() }, newSelections: { linkedAccount: false } })).not.toThrow();
  });
});

describe("assertValidGoalStatusTransition", () => {
  it.each([["active", "paused"], ["active", "completed"], ["paused", "active"], ["completed", "archived"], ["completed", "active"]] as const)("acepta %s → %s", (current, next) => {
    expect(() => assertValidGoalStatusTransition(current, next)).not.toThrow();
  });
  it("acepta el mismo estado", () => expect(() => assertValidGoalStatusTransition("archived", "archived")).not.toThrow());
  it.each([["paused", "completed"], ["completed", "paused"], ["archived", "active"]] as const)("rechaza %s → %s", (current, next) => {
    expect(() => assertValidGoalStatusTransition(current, next)).toThrow(/No se puede cambiar/);
  });
});

describe("validateGoalContributionInvariants", () => {
  const activeGoal = { currency: "COP" as const, status: "active" as const, linkedAccountId: "acc-2" };
  it("acepta aportes manuales y por transferencia válidos", () => {
    expect(() => validateGoalContributionInvariants({ amountMinor: 10, currency: "COP", source: "manual" }, { goal: activeGoal })).not.toThrow();
    expect(() => validateGoalContributionInvariants({ amountMinor: 10, currency: "COP", source: "transfer" }, { goal: activeGoal })).not.toThrow();
  });
  it("rechaza monto inválido", () => expect(() => validateGoalContributionInvariants({ amountMinor: 0, currency: "COP", source: "manual" }, { goal: activeGoal })).toThrow(/Monto inválido/));
  it("rechaza moneda distinta", () => expect(() => validateGoalContributionInvariants({ amountMinor: 10, currency: "USD", source: "manual" }, { goal: activeGoal })).toThrow(/Moneda inválida/));
  it.each(["paused", "completed", "archived"] as const)("rechaza meta %s", (status) => expect(() => validateGoalContributionInvariants({ amountMinor: 10, currency: "COP", source: "manual" }, { goal: { ...activeGoal, status } })).toThrow("Solo se puede aportar a una meta activa."));
  it("rechaza transferencia sin cuenta vinculada", () => expect(() => validateGoalContributionInvariants({ amountMinor: 10, currency: "COP", source: "transfer" }, { goal: { ...activeGoal, linkedAccountId: null } })).toThrow(/no tiene cuenta vinculada/));
});
