import { GoalContribution } from "../../models/GoalContribution";
import { SavingsGoal } from "../../models/SavingsGoal";
import { selectPriorityGoal } from "./priorityGoalSelector";

const goal = (id: string, overrides: Partial<SavingsGoal> = {}): SavingsGoal => ({ id, name: id, targetAmountMinor: 100, currency: "COP", icon: "savings", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), schemaVersion: 2, ...overrides });
const contribution = (id: string, goalId: string, amountMinor: number): GoalContribution => ({ id, goalId, amountMinor, currency: "COP", source: "manual", occurredAt: new Date(), createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 });

describe("selectPriorityGoal", () => {
  it("devuelve null sin metas activas", () => expect(selectPriorityGoal([goal("p", { status: "paused" })], [])).toBeNull());
  it("elige menor remainingMinor", () => expect(selectPriorityGoal([goal("far"), goal("near")], [contribution("c", "near", 80)])?.goal.id).toBe("near"));
  it("desempata por targetDate más próxima y deja sin fecha al final", () => expect(selectPriorityGoal([goal("none"), goal("late", { targetDate: new Date("2027-02-01") }), goal("early", { targetDate: new Date("2027-01-01") })], [])?.goal.id).toBe("early"));
  it("desempata por createdAt más antigua", () => expect(selectPriorityGoal([goal("new", { targetDate: new Date("2027-01-01"), createdAt: new Date("2026-02-01") }), goal("old", { targetDate: new Date("2027-01-01"), createdAt: new Date("2026-01-01") })], [])?.goal.id).toBe("old"));
  it.each(["paused", "completed", "archived"] as const)("nunca elige una meta %s", (status) => expect(selectPriorityGoal([goal("inactive", { status }), goal("active")], [contribution("c", "inactive", 99)])?.goal.id).toBe("active"));
});
