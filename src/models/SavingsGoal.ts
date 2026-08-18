import { CurrencyCode } from "../domain/money";

export type GoalStatus = "active" | "paused" | "completed" | "archived";

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  currency: CurrencyCode;
  targetDate?: Date | null;
  linkedAccountId?: string | null;
  icon: string;
  color: string;
  status: GoalStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

export type SerializedSavingsGoal = Omit<
  SavingsGoal,
  "targetDate" | "createdAt" | "updatedAt"
> & {
  targetDate?: string | null;
  createdAt: string;
  updatedAt: string;
};

export const serializeSavingsGoal = (goal: SavingsGoal): SerializedSavingsGoal => ({
  ...goal,
  targetDate:
    goal.targetDate instanceof Date ? goal.targetDate.toISOString() : goal.targetDate,
  createdAt: goal.createdAt.toISOString(),
  updatedAt: goal.updatedAt.toISOString(),
});

export const deserializeSavingsGoal = (goal: SerializedSavingsGoal): SavingsGoal => ({
  ...goal,
  targetDate: typeof goal.targetDate === "string" ? new Date(goal.targetDate) : goal.targetDate,
  createdAt: new Date(goal.createdAt),
  updatedAt: new Date(goal.updatedAt),
});
