import { GoalContribution } from "../../models/GoalContribution";
import { SavingsGoal } from "../../models/SavingsGoal";
import { GoalProgress, calculateGoalProgress } from "./goalProgressSelector";

export interface PriorityGoal { goal: SavingsGoal; progress: GoalProgress; }

export const selectPriorityGoal = (goals: SavingsGoal[], contributions: GoalContribution[]): PriorityGoal | null => {
  const activeGoals = goals.filter((goal) => goal.status === "active");
  if (activeGoals.length === 0) return null;
  const withProgress = activeGoals.map((goal) => ({ goal, progress: calculateGoalProgress(goal, contributions) }));
  withProgress.sort((a, b) => {
    if (a.progress.remainingMinor !== b.progress.remainingMinor) return a.progress.remainingMinor - b.progress.remainingMinor;
    const aDate = a.goal.targetDate ? a.goal.targetDate.getTime() : Infinity;
    const bDate = b.goal.targetDate ? b.goal.targetDate.getTime() : Infinity;
    if (aDate !== bDate) return aDate - bDate;
    return a.goal.createdAt.getTime() - b.goal.createdAt.getTime();
  });
  return withProgress[0];
};
