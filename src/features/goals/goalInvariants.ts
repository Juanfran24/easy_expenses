import { Account } from "../../models/Account";
import { CurrencyCode, isSafeAmountMinor } from "../../domain/money";
import { GoalContributionSource } from "../../models/GoalContribution";
import { GoalStatus, SavingsGoal } from "../../models/SavingsGoal";
import { Space } from "../../models/Space";

export interface GoalCandidate {
  name: string;
  targetAmountMinor: number;
  currency: CurrencyCode;
  targetDate?: Date | null;
  linkedAccountId?: string | null;
  icon: string;
  color: string;
}

export interface GoalInvariantContext {
  space: Pick<Space, "baseCurrency">;
  linkedAccount?: Pick<Account, "archivedAt"> | null;
  newSelections?: { linkedAccount?: boolean };
}

export const validateGoalInvariants = (
  candidate: GoalCandidate,
  context: GoalInvariantContext
): void => {
  if (!candidate.name.trim()) throw new Error("El nombre de la meta es obligatorio.");
  if (!isSafeAmountMinor(candidate.targetAmountMinor)) {
    throw new Error(
      `Monto objetivo inválido: ${candidate.targetAmountMinor}. Debe ser un entero mayor que cero.`
    );
  }
  if (candidate.currency !== context.space.baseCurrency) {
    throw new Error(
      `Moneda inválida: "${candidate.currency}". Debe coincidir con la moneda del espacio ("${context.space.baseCurrency}"), v1 no admite multi-moneda.`
    );
  }
  if (!candidate.icon.trim()) throw new Error("El ícono de la meta es obligatorio.");
  if (!candidate.color.trim()) throw new Error("El color de la meta es obligatorio.");
  if (candidate.linkedAccountId) {
    if (!context.linkedAccount) {
      throw new Error(
        `Cuenta no resuelta para linkedAccountId "${candidate.linkedAccountId}".`
      );
    }
    if ((context.newSelections?.linkedAccount ?? true) && context.linkedAccount.archivedAt) {
      throw new Error(
        `La cuenta "${candidate.linkedAccountId}" está archivada y no se puede seleccionar en un registro nuevo.`
      );
    }
  }
};

const VALID_GOAL_STATUS_TRANSITIONS: Record<GoalStatus, GoalStatus[]> = {
  active: ["paused", "archived", "completed"],
  paused: ["active", "archived"],
  // Deshacer un aporte puede dejar la meta por debajo del objetivo (ADR-0014).
  completed: ["active", "archived"],
  archived: [],
};

export const assertValidGoalStatusTransition = (
  current: GoalStatus,
  next: GoalStatus
): void => {
  if (current === next) return;
  if (!VALID_GOAL_STATUS_TRANSITIONS[current].includes(next)) {
    throw new Error(`No se puede cambiar el estado de la meta de "${current}" a "${next}".`);
  }
};

// El importe, el tipo y las cuentas de la transferencia deben coincidir siempre con los del aporte.
export class GoalContributionLockedError extends Error {
  constructor() {
    super("Este movimiento es un aporte a una meta. Para cambiarlo, deshaz el aporte y regístralo de nuevo.");
    this.name = "GoalContributionLockedError";
  }
}

// El primer envío llegó y el reintento traía otros datos: los aportes no se editan.
export class GoalContributionAlreadySavedError extends Error {
  constructor() {
    super("El aporte anterior sí quedó registrado, con los datos que tenía antes. Revísalo en «Aportes registrados» antes de registrar otro.");
    this.name = "GoalContributionAlreadySavedError";
  }
}

export interface GoalContributionCandidate {
  amountMinor: number;
  currency: CurrencyCode;
  source: GoalContributionSource;
}

export interface GoalContributionInvariantContext {
  goal: Pick<SavingsGoal, "currency" | "status" | "linkedAccountId">;
}

export const validateGoalContributionInvariants = (
  candidate: GoalContributionCandidate,
  context: GoalContributionInvariantContext
): void => {
  if (!isSafeAmountMinor(candidate.amountMinor)) {
    throw new Error(
      `Monto inválido: ${candidate.amountMinor}. Debe ser un entero mayor que cero.`
    );
  }
  if (candidate.currency !== context.goal.currency) {
    throw new Error(
      `Moneda inválida: "${candidate.currency}". Debe coincidir con la moneda de la meta ("${context.goal.currency}").`
    );
  }
  if (context.goal.status !== "active") {
    throw new Error("Solo se puede aportar a una meta activa.");
  }
  if (candidate.source === "transfer" && !context.goal.linkedAccountId) {
    throw new Error(
      "La meta no tiene cuenta vinculada; no se puede aportar por transferencia."
    );
  }
};
