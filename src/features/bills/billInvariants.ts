import { CurrencyCode, isSafeAmountMinor } from "../../domain/money";
import { Account } from "../../models/Account";
import {
  BillOccurrence,
  BillOccurrenceEffectiveStatus,
  BillOccurrenceStatus,
} from "../../models/BillOccurrence";
import { Space } from "../../models/Space";
import { SpaceCategory } from "../../models/SpaceCategory";
import { dateKeyInTimeZone } from "../../utils";

// Plan §9.1: forma mínima de un Bill candidato a escribirse (creación) o
// resultante de fusionar un patch sobre el existente (actualización) — solo
// los campos que las invariantes de esta sesión necesitan, mismo criterio
// que TransactionCandidate (transactionInvariants.ts).
export interface BillCandidate {
  defaultAmountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  defaultAccountId?: string | null;
}

export interface BillNewSelections {
  category?: boolean;
  account?: boolean;
}

export interface BillInvariantContext {
  space: Pick<Space, "baseCurrency">;
  category?: Pick<SpaceCategory, "name" | "type" | "archivedAt"> | null;
  account?: Pick<Account, "name" | "currency" | "archivedAt"> | null;
  newSelections?: BillNewSelections;
}

// Reintentar no lo resuelve: el mensaje dice qué cambiar y se puede mostrar tal cual.
export class ArchivedBillReferenceError extends Error {
  constructor(reference: string) {
    super(`${reference} está archivada. Edita el pago y elige otra.`);
    this.name = "ArchivedBillReferenceError";
  }
}

const isArchived = (entity?: { archivedAt?: Date | null } | null): boolean =>
  !!entity?.archivedAt;

const isNewSelection = (
  context: BillInvariantContext,
  key: keyof BillNewSelections
): boolean => context.newSelections?.[key] ?? true;

// Plan §8.3 ("una categoría de gasto") y §9.1 (moneda del espacio, cuenta/
// categoría no archivada en una selección nueva) — mismo criterio que
// validateTransactionInvariants, sin la distinción ingreso/gasto/
// transferencia porque Bill no la tiene.
export const validateBillInvariants = (
  candidate: BillCandidate,
  context: BillInvariantContext
): void => {
  if (!isSafeAmountMinor(candidate.defaultAmountMinor)) {
    throw new Error(
      `Monto inválido: ${candidate.defaultAmountMinor}. Debe ser un entero mayor que cero.`
    );
  }

  if (candidate.currency !== context.space.baseCurrency) {
    throw new Error(
      `Moneda inválida: "${candidate.currency}". Debe coincidir con la moneda del espacio ("${context.space.baseCurrency}"), v1 no admite multi-moneda.`
    );
  }

  if (!context.category) {
    throw new Error(`Categoría no resuelta para categoryId "${candidate.categoryId}".`);
  }
  if (isNewSelection(context, "category") && isArchived(context.category)) {
    throw new ArchivedBillReferenceError(`La categoría ${context.category.name}`);
  }
  if (context.category.type !== "expense") {
    throw new Error(
      `La categoría "${candidate.categoryId}" es de tipo "${context.category.type}"; una obligación requiere una categoría de gasto.`
    );
  }

  if (candidate.defaultAccountId) {
    if (!context.account) {
      throw new Error(
        `Cuenta no resuelta para defaultAccountId "${candidate.defaultAccountId}".`
      );
    }
    if (isNewSelection(context, "account") && isArchived(context.account)) {
      throw new ArchivedBillReferenceError(`La cuenta ${context.account.name}`);
    }
    if (context.account.currency !== context.space.baseCurrency) {
      throw new Error(
        `La cuenta predeterminada debe compartir la moneda del espacio (v1 no admite multi-moneda).`
      );
    }
  }
};

const VALID_BILL_OCCURRENCE_STATUS_TRANSITIONS: Record<
  BillOccurrenceStatus,
  BillOccurrenceStatus[]
> = {
  scheduled: ["paid", "skipped"],
  paid: ["scheduled"],
  skipped: [],
};

// Plan §8.3: los arcos del diagrama son por estado EFECTIVO ("scheduled" →
// "due" → "overdue" son la misma fila persistida, "scheduled"); la única
// transición persistida real hacia "paid" es "scheduled -> paid" (cubre
// "pago anticipado", "confirmar pago" desde due y desde overdue, que en
// disco son todas "scheduled"). "paid --> due: deshacer con confirmación"
// se traduce a "paid -> scheduled": `due` no se escribe, así que al
// deshacer el documento vuelve a ser una ocurrencia programada y
// `due`/`overdue` se recalculan solos comparando `dueAt` contra el reloj
// (deshacer de verdad, con su confirmación, es S-06.5 — aquí solo se deja
// la transición permitida). El diagrama no dibuja ninguna salida desde
// "skipped": se trata como terminal, mismo criterio que "void" en
// FinanceTransaction (transactionInvariants.ts).
export const assertValidBillOccurrenceStatusTransition = (
  current: BillOccurrenceStatus,
  next: BillOccurrenceStatus
): void => {
  if (current === next) return;
  if (!VALID_BILL_OCCURRENCE_STATUS_TRANSITIONS[current].includes(next)) {
    throw new Error(
      `No se puede cambiar el estado de la obligación de "${current}" a "${next}".`
    );
  }
};

// Plan §9.1: "un BillOccurrence pagado solo puede tener una transacción
// vinculada" — no se puede fijar linkedTransactionId sobre una ocurrencia
// que ya tiene uno. El batch atómico real de "Marcar pagado" (crear la
// transacción + esta actualización + cancelar notificación, todo o nada) es
// S-06.5; aquí solo se deja la barrera para que no pueda vincularse dos
// veces.
export const assertSingleLinkedTransaction = (
  existing: Pick<BillOccurrence, "linkedTransactionId">
): void => {
  if (existing.linkedTransactionId) {
    throw new Error(
      `La ocurrencia ya tiene una transacción vinculada (${existing.linkedTransactionId}); no puede vincularse a otra sin deshacer primero.`
    );
  }
};

// Plan §8.3: "due y overdue son estados efectivos derivados de dueAt, la
// zona horaria y el reloj; no requieren escribir un documento solo porque
// pasó el tiempo." Compara la fecha calendario de `dueAt` contra la de
// `now`, ambas en la zona horaria del ESPACIO (no la del dispositivo):
// mismo día → "due" (vence hoy); día anterior → "overdue"; día posterior →
// "scheduled" (todavía no llega). Una ocurrencia "paid"/"skipped" siempre
// devuelve su propio estado persistido, nunca se deriva.
export const deriveBillOccurrenceEffectiveStatus = (
  occurrence: Pick<BillOccurrence, "status" | "dueAt">,
  timezone: string,
  now: Date = new Date()
): BillOccurrenceEffectiveStatus => {
  if (occurrence.status === "paid" || occurrence.status === "skipped") {
    return occurrence.status;
  }

  const dueKey = dateKeyInTimeZone(occurrence.dueAt, timezone);
  const todayKey = dateKeyInTimeZone(now, timezone);
  if (dueKey === todayKey) return "due";
  if (dueKey < todayKey) return "overdue";
  return "scheduled";
};
