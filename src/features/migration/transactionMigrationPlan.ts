import { CurrencyCode, getCurrencyExponent, isSafeAmountMinor } from "../../domain/money";
import { TransactionType } from "../../models/FinanceTransaction";
import { SpaceCategoryType } from "../../models/SpaceCategory";
import { DEFAULT_CATEGORIES } from "../categories/defaultCategories";
import { buildCategoryIndex, resolveCategoryReference } from "./categoryResolution";
import { LegacyDataset } from "./legacyDocs";

// Categoría v2 ya persistida (S-05.2) que esta sesión necesita para
// resolver `Transaction.category` legado a un `categoryId` real. Forma
// mínima: solo lo que hace falta para la resolución, no `SpaceCategory`
// completo (nada aquí necesita `icon`/`color`/`archivedAt`).
export interface V2CategoryIndexEntry {
  id: string;
  legacyId?: string;
  name: string;
  type: SpaceCategoryType;
}

export interface OwnerMigrationContext {
  spaceBaseCurrency: CurrencyCode;
  categories: V2CategoryIndexEntry[];
}

// ownerUserId -> contexto de SU espacio personal. Solo contiene una entrada
// para usuarios que YA TIENEN espacio (PR-04); un usuario ausente de este
// mapa se reporta como `missingSpace` y ninguna de sus transacciones se
// intenta resolver.
export type OwnerMigrationContextByOwner = Map<string, OwnerMigrationContext>;

export interface TransactionMigrationCandidate {
  ownerUserId: string;
  legacyId: string;
  type: Extract<TransactionType, "income" | "expense">;
  amountMinor: number;
  currency: CurrencyCode;
  occurredAt: Date;
  categoryId: string;
  payee?: string;
  note?: string;
  costNature?: "fixed" | "variable";
  paymentMethod?: "cash" | "electronic";
  createdAt: Date;
  updatedAt: Date;
}

export type TransactionMigrationIssueKind =
  | "orphan"
  | "missingSpace"
  | "invalidType"
  | "invalidAmount"
  | "invalidDate"
  | "unresolvedCategory";

export interface TransactionMigrationIssue {
  ownerUserId?: string;
  legacyId: string;
  kind: TransactionMigrationIssueKind;
  detail: string;
}

export interface TransactionMigrationPlan {
  candidates: TransactionMigrationCandidate[];
  issues: TransactionMigrationIssue[];
}

const mapLegacyType = (
  type: unknown
): Extract<TransactionType, "income" | "expense"> | undefined =>
  type === "ingreso" ? "income" : type === "gasto" ? "expense" : undefined;

const mapLegacyCategoryType = (type: unknown): SpaceCategoryType | undefined =>
  type === "Ingreso" ? "income" : type === "Gasto" ? "expense" : undefined;

const findDefaultCategory = (id: string) =>
  DEFAULT_CATEGORIES.find((category) => category.id === id);

// Duck-typing deliberado (sin `instanceof Timestamp`): este módulo vive bajo
// `src/features/migration`, sin ningún import de Firebase (ni cliente ni
// Admin SDK), para que Metro nunca tenga que resolverlo y para que las
// pruebas puras no dependan de qué SDK escribió el dato. Un `Timestamp` de
// `firebase-admin/firestore` (lo que de verdad devuelve `doc.data()` en los
// scripts) y un `Date` de fixtures ambos pasan por aquí sin más import que
// éste.
const coerceLegacyDate = (value: unknown): Date | undefined => {
  if (value instanceof Date) return value;
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  return undefined;
};

// Resuelve `Transaction.category` (legado) contra las categorías v2 YA
// migradas del espacio del usuario (S-05.2). No basta con reutilizar
// `resolveCategoryReference` (que solo dice "es una categoría real de este
// usuario" o "es un id default- conocido"): S-05.2 solo materializó una
// categoría v2 con `legacyId` = id sintético cuando el usuario NO tenía ya
// una categoría real con el mismo nombre+tipo — si sí la tenía, esa real es
// la que existe en v2 (con su propio `legacyId` real), y hay que encontrarla
// por nombre+tipo, exactamente el mismo criterio que
// `categoryMigrationPlan.ts` usó para decidir no duplicarla.
const resolveV2CategoryId = (
  legacyCategoryId: string | undefined,
  ownerUserId: string,
  legacyCategoryIndex: ReturnType<typeof buildCategoryIndex>,
  v2Categories: V2CategoryIndexEntry[]
): { resolved: true; categoryId: string } | { resolved: false; reason: string } => {
  const resolution = resolveCategoryReference(legacyCategoryId, ownerUserId, legacyCategoryIndex);
  if (!resolution.resolved) {
    return { resolved: false, reason: resolution.reason };
  }

  if (resolution.via === "real") {
    const match = v2Categories.find((category) => category.legacyId === legacyCategoryId);
    return match
      ? { resolved: true, categoryId: match.id }
      : {
          resolved: false,
          reason: `categoría real "${legacyCategoryId}" del usuario aún no está migrada a v2`,
        };
  }

  // via "default"
  const definition = findDefaultCategory(legacyCategoryId as string);
  const definitionType = definition ? mapLegacyCategoryType(definition.type) : undefined;
  if (!definition || !definitionType) {
    return {
      resolved: false,
      reason: `catálogo de categorías por defecto sin "${legacyCategoryId}"`,
    };
  }

  const nameTypeMatch = v2Categories.find(
    (category) =>
      category.type === definitionType &&
      category.name.trim().toLowerCase() === definition.name.trim().toLowerCase()
  );
  if (nameTypeMatch) return { resolved: true, categoryId: nameTypeMatch.id };

  const syntheticMatch = v2Categories.find((category) => category.legacyId === legacyCategoryId);
  if (syntheticMatch) return { resolved: true, categoryId: syntheticMatch.id };

  return {
    resolved: false,
    reason: `categoría por defecto "${legacyCategoryId}" aún no está migrada a v2`,
  };
};

// Plan §12.2: aplica el mapeo completo de `Transaction` legado a
// `FinanceTransaction` v2 — `amount`→`amountMinor`, `date`→`occurredAt`,
// `ingreso/gasto`→`income/expense`, cuenta "Sin asignar" (asignada por quien
// orqueste este plan, no aquí: ver scripts/migration), `localTypeTransaction`
// →`costNature` sin crear ninguna recurrencia, `paymentMethod` conservado
// como campo legado temporal. Solo CALCULA el plan — no toca Firestore, no
// decide escribir nada (eso es scripts/migration, Admin SDK). Deliberadamente
// nunca produce un candidato con `categoryId` ausente: §9.1 exige que
// income/expense tengan categoría, así que una transacción cuya categoría no
// se puede resolver contra el índice v2 no se migra — se reporta como
// `unresolvedCategory` (decisión consultada con el usuario, ver ADR-0009,
// mismo criterio "sin inferencias peligrosas" que ya usó S-05.2).
export const buildTransactionMigrationPlan = (
  dataset: LegacyDataset,
  contextByOwner: OwnerMigrationContextByOwner
): TransactionMigrationPlan => {
  const candidates: TransactionMigrationCandidate[] = [];
  const issues: TransactionMigrationIssue[] = [];
  const legacyCategoryIndex = buildCategoryIndex(dataset.categories);

  for (const doc of dataset.transactions) {
    const { data } = doc;
    const userId = typeof data.userId === "string" && data.userId.length > 0 ? data.userId : undefined;

    if (!userId) {
      issues.push({
        legacyId: doc.id,
        kind: "orphan",
        detail: "transacción sin userId, no se puede asignar a ningún espacio",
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

    const mappedType = mapLegacyType(data.type);
    if (!mappedType) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "invalidType",
        detail: `type desconocido: ${String(data.type)}`,
      });
      continue;
    }

    const occurredAt = coerceLegacyDate(data.date);
    if (!occurredAt) {
      issues.push({
        ownerUserId: userId,
        legacyId: doc.id,
        kind: "invalidDate",
        detail: `date inválida: ${String(data.date)}`,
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

    const legacyCategoryId = typeof data.category === "string" ? data.category : undefined;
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

    const createdAt = coerceLegacyDate(data.createdAt) ?? occurredAt;
    const updatedAt = coerceLegacyDate(data.updatedAt) ?? createdAt;

    candidates.push({
      ownerUserId: userId,
      legacyId: doc.id,
      type: mappedType,
      amountMinor: scaledAmount,
      currency: context.spaceBaseCurrency,
      occurredAt,
      categoryId: categoryResolution.categoryId,
      payee: typeof data.name === "string" && data.name.length > 0 ? data.name : undefined,
      note: typeof data.description === "string" && data.description.length > 0 ? data.description : undefined,
      costNature:
        data.localTypeTransaction === "fijo"
          ? "fixed"
          : data.localTypeTransaction === "variable"
            ? "variable"
            : undefined,
      paymentMethod:
        data.paymentMethod === "cash" || data.paymentMethod === "electronic"
          ? data.paymentMethod
          : undefined,
      createdAt,
      updatedAt,
    });
  }

  return { candidates, issues };
};
