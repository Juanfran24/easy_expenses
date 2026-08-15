import { CurrencyCode, isSafeAmountMinor } from "../../domain/money";
import { Account } from "../../models/Account";
import { RecurringOccurrence, RecurringOccurrenceStatus } from "../../models/RecurringOccurrence";
import { RecurringRuleType } from "../../models/RecurringRule";
import { Space } from "../../models/Space";
import { SpaceCategory } from "../../models/SpaceCategory";

// Plan §9.1, mismo criterio que TransactionCandidate/validateTransactionInvariants
// (features/transactions/transactionInvariants.ts) para la rama income/expense:
// un RecurringRule no admite transferencia (plan §8.4), así que no necesita
// la distinción de esa función completa, solo su mitad income/expense.
export interface RecurringRuleCandidate {
  type: RecurringRuleType;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  accountId: string;
}

export interface RecurringRuleNewSelections {
  category?: boolean;
  account?: boolean;
}

export interface RecurringRuleInvariantContext {
  space: Pick<Space, "baseCurrency">;
  category?: Pick<SpaceCategory, "type" | "archivedAt"> | null;
  account?: Pick<Account, "currency" | "archivedAt"> | null;
  newSelections?: RecurringRuleNewSelections;
}

const isArchived = (entity?: { archivedAt?: Date | null } | null): boolean =>
  !!entity?.archivedAt;

const isNewSelection = (
  context: RecurringRuleInvariantContext,
  key: keyof RecurringRuleNewSelections
): boolean => context.newSelections?.[key] ?? true;

// Plan §9.1 ("income y expense requieren accountId y categoryId... la
// categoría debe corresponder al tipo") aplicado a la plantilla recurrente,
// no a una transacción puntual — mismo criterio que validateBillInvariants
// (features/bills/billInvariants.ts), adaptado a que aquí sí hay
// income/expense (Bill siempre es gasto).
export const validateRecurringRuleInvariants = (
  candidate: RecurringRuleCandidate,
  context: RecurringRuleInvariantContext
): void => {
  if (!isSafeAmountMinor(candidate.amountMinor)) {
    throw new Error(
      `Monto inválido: ${candidate.amountMinor}. Debe ser un entero mayor que cero.`
    );
  }

  if (candidate.currency !== context.space.baseCurrency) {
    throw new Error(
      `Moneda inválida: "${candidate.currency}". Debe coincidir con la moneda del espacio ("${context.space.baseCurrency}"), v1 no admite multi-moneda.`
    );
  }

  if (!context.account) {
    throw new Error(`Cuenta no resuelta para accountId "${candidate.accountId}".`);
  }
  if (isNewSelection(context, "account") && isArchived(context.account)) {
    throw new Error(
      `La cuenta "${candidate.accountId}" está archivada y no se puede seleccionar en un registro nuevo.`
    );
  }
  if (context.account.currency !== context.space.baseCurrency) {
    throw new Error(
      `La cuenta debe compartir la moneda del espacio (v1 no admite multi-moneda).`
    );
  }

  if (!context.category) {
    throw new Error(`Categoría no resuelta para categoryId "${candidate.categoryId}".`);
  }
  if (isNewSelection(context, "category") && isArchived(context.category)) {
    throw new Error(
      `La categoría "${candidate.categoryId}" está archivada y no se puede seleccionar en un registro nuevo.`
    );
  }
  if (context.category.type !== candidate.type) {
    throw new Error(
      `La categoría "${candidate.categoryId}" es de tipo "${context.category.type}" y no corresponde al tipo de regla "${candidate.type}".`
    );
  }
};

const VALID_RECURRING_OCCURRENCE_STATUS_TRANSITIONS: Record<
  RecurringOccurrenceStatus,
  RecurringOccurrenceStatus[]
> = {
  pending: ["confirmed", "skipped"],
  confirmed: [],
  skipped: [],
};

// Plan §8.4: "no auto-publica dinero en v1; presenta pendientes para
// confirmar." Mismo criterio que assertValidBillOccurrenceStatusTransition
// (billInvariants.ts), pero sin el arco "confirmed -> pending" que
// BillOccurrence sí tiene ("paid -> scheduled", el deshacer con
// confirmación): esa decisión de ciclo de vida es explícitamente S-07.2
// (plan: "al editar una regla, preguntar si cambia solo futuras
// ocurrencias..."), no de esta sesión — aquí ambos estados terminales
// (confirmed/skipped) se dejan cerrados hasta que S-07.2 decida si abren
// alguna transición de deshacer.
export const assertValidRecurringOccurrenceStatusTransition = (
  current: RecurringOccurrenceStatus,
  next: RecurringOccurrenceStatus
): void => {
  if (current === next) return;
  if (!VALID_RECURRING_OCCURRENCE_STATUS_TRANSITIONS[current].includes(next)) {
    throw new Error(
      `No se puede cambiar el estado de la ocurrencia recurrente de "${current}" a "${next}".`
    );
  }
};

// Mismo criterio que assertSingleLinkedTransaction (billInvariants.ts):
// una ocurrencia confirmada solo puede tener una transacción vinculada.
export const assertSingleLinkedRecurringTransaction = (
  existing: Pick<RecurringOccurrence, "linkedTransactionId">
): void => {
  if (existing.linkedTransactionId) {
    throw new Error(
      `La ocurrencia ya tiene una transacción vinculada (${existing.linkedTransactionId}); no puede vincularse a otra.`
    );
  }
};
