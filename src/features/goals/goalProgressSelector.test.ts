import { GoalContribution } from "../../models/GoalContribution";
import { calculateGoalProgress } from "./goalProgressSelector";

const contribution = (id: string, goalId: string, amountMinor: number): GoalContribution => ({ id, goalId, amountMinor, currency: "COP", source: "manual", occurredAt: new Date(), createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 });
const goal = { id: "goal-1", targetAmountMinor: 100 };

describe("calculateGoalProgress", () => {
  it("devuelve cero sin aportes", () => expect(calculateGoalProgress(goal, [])).toEqual({ contributedMinor: 0, remainingMinor: 100, progressRatio: 0, isComplete: false }));
  it("suma aportes parciales", () => expect(calculateGoalProgress(goal, [contribution("c1", "goal-1", 30), contribution("c2", "goal-1", 20)])).toEqual({ contributedMinor: 50, remainingMinor: 50, progressRatio: 0.5, isComplete: false }));
  it("no baja el restante de cero al exceder", () => expect(calculateGoalProgress(goal, [contribution("c1", "goal-1", 120)])).toEqual({ contributedMinor: 120, remainingMinor: 0, progressRatio: 1.2, isComplete: true }));
  it("ignora aportes de otras metas", () => expect(calculateGoalProgress(goal, [contribution("c1", "other", 90)])).toMatchObject({ contributedMinor: 0, remainingMinor: 100 }));
});
