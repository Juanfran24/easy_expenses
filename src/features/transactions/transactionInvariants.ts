import { CurrencyCode, isSafeAmountMinor } from "../../domain/money";
import { Account } from "../../models/Account";
import {
  FinanceTransaction,
  TransactionStatus,
  TransactionType,
} from "../../models/FinanceTransaction";
import { Space } from "../../models/Space";
import { SpaceCategory } from "../../models/SpaceCategory";

// Plan §9.1: forma mínima de una FinanceTransaction candidata a escribirse
// (creación) o resultante de fusionar un patch sobre la existente
// (actualización) — solo los campos que las invariantes de esta sesión
// necesitan, no el documento completo.
export interface TransactionCandidate {
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  accountId?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  categoryId?: string;
}

// Qué referencias de `context` son una "selección nueva" en esta escritura,
// a diferencia de una que ya existía sin tocarse. Plan §9.1: "una cuenta o
// categoría archivada se puede leer en históricos, pero no seleccionar en
// registros nuevos" — no prohíbe conservar una referencia ya guardada si la
// entidad se archivó después de que la transacción se creó. En una creación
// todo es selección nueva (todas por defecto en `true`); una actualización
// que no toca un campo debe marcarlo explícitamente en `false`.
export interface TransactionNewSelections {
  account?: boolean;
  sourceAccount?: boolean;
  destinationAccount?: boolean;
  category?: boolean;
}

export interface TransactionInvariantContext {
  space: Pick<Space, "baseCurrency">;
  account?: Pick<Account, "currency" | "archivedAt"> | null;
  sourceAccount?: Pick<Account, "currency" | "archivedAt"> | null;
  destinationAccount?: Pick<Account, "currency" | "archivedAt"> | null;
  category?: Pick<SpaceCategory, "type" | "archivedAt"> | null;
  newSelections?: TransactionNewSelections;
}

// Reintentar no lo resuelve: el mensaje dice qué cambiar y se puede mostrar tal cual.
export class ArchivedSelectionError extends Error {
  constructor(reference: string) {
    super(`${reference} está archivada. Elige otra.`);
    this.name = "ArchivedSelectionError";
  }
}

const isArchived = (entity?: { archivedAt?: Date | null } | null): boolean =>
  !!entity?.archivedAt;

const isNewSelection = (
  context: TransactionInvariantContext,
  key: keyof TransactionNewSelections
): boolean => context.newSelections?.[key] ?? true;

// Valida las invariantes obligatorias del plan §9.1 para una FinanceTransaction
// candidata: monto seguro, moneda del espacio, campos requeridos/prohibidos
// según el tipo, cuentas distintas en transferencia, cuenta/categoría no
// archivada en una selección nueva, y la categoría corresponde al tipo.
// Lanza en la primera violación encontrada con un mensaje legible.
export const validateTransactionInvariants = (
  candidate: TransactionCandidate,
  context: TransactionInvariantContext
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

  if (candidate.type === "income" || candidate.type === "expense") {
    if (!candidate.accountId) {
      throw new Error(`Una transacción de tipo "${candidate.type}" requiere accountId.`);
    }
    if (!candidate.categoryId) {
      throw new Error(`Una transacción de tipo "${candidate.type}" requiere categoryId.`);
    }
    if (candidate.sourceAccountId || candidate.destinationAccountId) {
      throw new Error(
        `Una transacción de tipo "${candidate.type}" no acepta sourceAccountId/destinationAccountId.`
      );
    }
    if (!context.account) {
      throw new Error(`Cuenta no resuelta para accountId "${candidate.accountId}".`);
    }
    if (isNewSelection(context, "account") && isArchived(context.account)) {
      throw new ArchivedSelectionError("La cuenta elegida");
    }
    if (!context.category) {
      throw new Error(`Categoría no resuelta para categoryId "${candidate.categoryId}".`);
    }
    if (isNewSelection(context, "category") && isArchived(context.category)) {
      throw new ArchivedSelectionError("La categoría elegida");
    }
    if (context.category.type !== candidate.type) {
      throw new Error(
        `La categoría "${candidate.categoryId}" es de tipo "${context.category.type}" y no corresponde al tipo de transacción "${candidate.type}".`
      );
    }
    return;
  }

  // transfer
  if (candidate.accountId || candidate.categoryId) {
    throw new Error(`Una transferencia no acepta accountId ni categoryId.`);
  }
  if (!candidate.sourceAccountId || !candidate.destinationAccountId) {
    throw new Error(`Una transferencia requiere sourceAccountId y destinationAccountId.`);
  }
  if (candidate.sourceAccountId === candidate.destinationAccountId) {
    throw new Error(`Una transferencia requiere cuentas distintas.`);
  }
  if (!context.sourceAccount) {
    throw new Error(
      `Cuenta de origen no resuelta para sourceAccountId "${candidate.sourceAccountId}".`
    );
  }
  if (!context.destinationAccount) {
    throw new Error(
      `Cuenta de destino no resuelta para destinationAccountId "${candidate.destinationAccountId}".`
    );
  }
  if (isNewSelection(context, "sourceAccount") && isArchived(context.sourceAccount)) {
    throw new ArchivedSelectionError("La cuenta de origen");
  }
  if (isNewSelection(context, "destinationAccount") && isArchived(context.destinationAccount)) {
    throw new ArchivedSelectionError("La cuenta de destino");
  }
  if (context.sourceAccount.currency !== context.destinationAccount.currency) {
    throw new Error(
      `Una transferencia requiere que ambas cuentas compartan moneda (v1 no admite multi-moneda).`
    );
  }
};

// Plan §9.1: "una transacción vinculada a una obligación no puede cambiar de
// tipo". `billOccurrenceId`/`recurringOccurrenceId` son el vínculo (S-06.x
// los crea; ausentes en toda transacción registrada directamente hoy).
export const assertTransactionTypeNotLocked = (
  existing: Pick<FinanceTransaction, "type" | "billOccurrenceId" | "recurringOccurrenceId">,
  nextType: TransactionType
): void => {
  const linkedToObligation = !!existing.billOccurrenceId || !!existing.recurringOccurrenceId;
  if (linkedToObligation && nextType !== existing.type) {
    throw new Error(
      `No se puede cambiar el tipo de "${existing.type}" a "${nextType}": la transacción está vinculada a una obligación (bill/recurring).`
    );
  }
};

const VALID_STATUS_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  pending: ["posted", "void"],
  posted: ["void"],
  void: [],
};

// S-05.7 (plan §8.2/anexo §8.4: "estados pendiente/publicada/anulada con sus
// transiciones"). Ninguna transacción nace "pending" hoy (S-05.4: toda
// creación nace "posted"; "pending" queda para cuando PR-07 materialice
// ocurrencias recurrentes sin publicar) — se valida igual para que el
// detalle tenga una única fuente de verdad, no reglas distintas por
// pantalla. "void" es terminal: a diferencia de `BillOccurrence` (plan §8.3,
// que sí permite deshacer un pago), anular una transacción no tiene
// deshacer en v1.
export const assertValidStatusTransition = (
  current: TransactionStatus,
  next: TransactionStatus
): void => {
  if (current === next) return;
  if (!VALID_STATUS_TRANSITIONS[current].includes(next)) {
    throw new Error(`No se puede cambiar el estado de "${current}" a "${next}".`);
  }
};
