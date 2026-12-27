import { GoalContribution } from "../../models/GoalContribution";
import { SavingsGoal } from "../../models/SavingsGoal";

export interface GoalProgress {
  contributedMinor: number;
  remainingMinor: number;
  progressRatio: number;
  isComplete: boolean;
}

export const calculateGoalProgress = (
  goal: Pick<SavingsGoal, "id" | "targetAmountMinor">,
  contributions: GoalContribution[]
): GoalProgress => {
  const contributedMinor = contributions
    .filter((contribution) => contribution.goalId === goal.id)
    .reduce((sum, contribution) => sum + contribution.amountMinor, 0);
  const remainingMinor = Math.max(goal.targetAmountMinor - contributedMinor, 0);
  const progressRatio = goal.targetAmountMinor > 0 ? contributedMinor / goal.targetAmountMinor : 0;
  return { contributedMinor, remainingMinor, progressRatio, isComplete: contributedMinor >= goal.targetAmountMinor };
};
