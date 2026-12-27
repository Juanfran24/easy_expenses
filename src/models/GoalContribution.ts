import { CurrencyCode } from "../domain/money";

export type GoalContributionSource = "transfer" | "manual";

export interface GoalContribution {
  id: string;
  goalId: string;
  amountMinor: number;
  currency: CurrencyCode;
  source: GoalContributionSource;
  transactionId?: string;
  sourceAccountId?: string;
  note?: string;
  occurredAt: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}
