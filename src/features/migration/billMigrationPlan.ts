import { CurrencyCode, getCurrencyExponent, isSafeAmountMinor } from "../../domain/money";
import { BillOccurrenceStatus } from "../../models/BillOccurrence";
import { buildCategoryIndex, OwnerMigrationContextByOwner, resolveV2CategoryId } from "./categoryResolution";
import { LegacyDataset } from "./legacyDocs";

// Candidato a materializarse como un `Bill` (no recurrente) + su
// `BillOccurrence` en `spaces/{spaceId}/bills`/`billOccurrences` — un
// `Payment` legado siempre produce exactamente un par (ADR-0011).
// `defaultAccountId` no aparece aquí: el plan §12.2 fija que siempre es
// `null` (`paymentSources` son categorías de ingreso mal usadas, no se
// puede inferir una cuenta real), así que el orquestador (scripts/
// migration) lo escribe fijo, no hace falta cargarlo por candidato.
export interface BillMigrationCandidate {
  ownerUserId: string;
  legacyId: string;
  name: string;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  timezone: string;
  reminderOffsetsDays: number[];
  dueAt: Date;
  status: Extract<BillOccurrenceStatus, "scheduled" | "paid">;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type BillMigrationIssueKind =
  | "orphan"
  | "missingSpace"
  | "invalidAmount"
  | "invalidDate"
  | "unresolvedCategory"
  | "needsReview";

export interface BillMigrationIssue {
  ownerUserId?: string;
  legacyId: string;
  kind: BillMigrationIssueKind;
  detail: string;
}

export interface BillMigrationPlan {
  candidates: BillMigrationCandidate[];
  issues: BillMigrationIssue[];
}

// Mismo duck-typing que transactionMigrationPlan.ts (sin `instanceof
// Timestamp`, este módulo no importa Firebase).
const coerceLegacyDate = (value: unknown): Date | undefined => {
  if (value instanceof Date) return value;
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  return undefined;
};

// Plan §12.2 (ADR-0011): aplica el mapeo completo de `Payment` legado a
// `Bill` no recurrente + `BillOccurrence` — `expirationDate`→`dueAt`,
// `amount`→`amountMinor` (Bill.defaultAmountMinor y BillOccurrence.
// amountMinor, el mismo valor en la migración inicial), `isPaid`/`paidDate`
// →`status`/`paidAt`, `alertDaysBefore`→`reminderOffsetsDays` (arreglo de
// un elemento cuando existe, dato real trasladado, no inventado).
// `defaultAccountId` siempre `null` (regla explícita del plan, no se
// intenta inferir una cuenta de `paymentSources`). Solo CALCULA el plan —
// no toca Firestore (eso es scripts/migration, Admin SDK). Deliberadamente
// nunca produce un candidato con 0 o ≥2 categorías: sin ellas no hay forma
// de elegir cuál corresponde, se reporta `needsReview` para resolución
// manual (mismo criterio que dryRunReport.ts ya usaba desde S-05.1).
export const buildBillMigrationPlan = (
  dataset: LegacyDataset,
  contextByOwner: OwnerMigrationContextByOwner
): BillMigrationPlan => {
  const candidates: BillMigrationCandidate[] = [];
  const issues: BillMigrationIssue[] = [];
  const legacyCategoryIndex = buildCategoryIndex(dataset.categories);

  for (const doc of dataset.payments) {
    const { data } = doc;
    const userId = typeof data.userId === "string" && data.userId.length > 0 ? data.userId : undefined;

    if (!userId) {
      issues.push({
        legacyId: doc.id,
        kind: "orphan",
        detail: "pago sin userId, no se puede asignar a ningún espacio",
      });
      continue;
    }

    const context = contextByOwner.get(userId);
    if (!context) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "missingSpace",
        detail: "el usuario no tiene espacio personal",
      });
      continue;
    }

    const categories = Array.isArray(data.categories) ? data.categories : [];
    if (categories.length === 0) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "needsReview",
        detail: "sin categoría asignada, requiere selección manual",
      });
      continue;
    }
    if (categories.length > 1) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "needsReview",
        detail: `varias categorías (${categories.length}), requiere selección manual`,
      });
      continue;
    }

    const dueAt = coerceLegacyDate(data.expirationDate);
    if (!dueAt) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "invalidDate",
        detail: `expirationDate inválida: ${String(data.expirationDate)}`,
      });
      continue;
    }

    const exponent = getCurrencyExponent(context.spaceBaseCurrency);
    const rawAmount = data.amount;
    const scaledAmount =
      typeof rawAmount === "number" && Number.isFinite(rawAmount)
        ? Math.round(rawAmount * 10 ** exponent * 1e6) / 1e6
        : NaN;
    if (!isSafeAmountMinor(scaledAmount) || !Number.isInteger(scaledAmount)) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "invalidAmount",
        detail: `amount inválido para migrar a ${context.spaceBaseCurrency} (exponente ${exponent}): ${String(rawAmount)}`,
      });
      continue;
    }

    const [only] = categories;
    const legacyCategoryId = typeof only === "string" ? only : undefined;
    const categoryResolution = resolveV2CategoryId(
      legacyCategoryId,
      userId,
      legacyCategoryIndex,
      context.categories
    );
    if (!categoryResolution.resolved) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "unresolvedCategory",
        detail: categoryResolution.reason,
      });
      continue;
    }

    const isPaid = data.isPaid === true;
    const paidAt = isPaid ? coerceLegacyDate(data.paidDate) : undefined;
    const alertDaysBefore = data.alertDaysBefore;
    const reminderOffsetsDays = typeof alertDaysBefore === "number" ? [alertDaysBefore] : [];

    const createdAt = coerceLegacyDate(data.createdAt) ?? dueAt;
    const updatedAt = coerceLegacyDate(data.updatedAt) ?? createdAt;

    candidates.push({
      ownerUserId: userId,
      legacyId: doc.id,
      name: typeof data.name === "string" && data.name.length > 0 ? data.name : "Sin nombre",
      amountMinor: scaledAmount,
      currency: context.spaceBaseCurrency,
      categoryId: categoryResolution.categoryId,
      timezone: context.spaceTimezone,
      reminderOffsetsDays,
      dueAt,
      status: isPaid ? "paid" : "scheduled",
      paidAt,
      createdAt,
      updatedAt,
    });
  }

  return { candidates, issues };
};
