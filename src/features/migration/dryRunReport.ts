import {
  buildCategoryIndex,
  resolveCategoryReference,
} from "./categoryResolution";
import { LegacyDataset, RawLegacyDoc } from "./legacyDocs";

export type DryRunIssueKind =
  | "orphan"
  | "nonIntegerAmount"
  | "unresolvedCategory"
  | "needsReview"
  | "duplicateId";

export interface DryRunIssue {
  collection: "transactions" | "payments" | "categories";
  docId: string;
  userId?: string;
  kind: DryRunIssueKind;
  detail: string;
}

export interface DryRunUserSummary {
  userId: string;
  transactionCount: number;
  paymentCount: number;
  categoryCount: number;
}

export interface DryRunReportSummary {
  orphans: number;
  nonIntegerAmounts: number;
  unresolvedCategories: number;
  needsReview: number;
  duplicateIds: number;
}

export interface DryRunReport {
  documentCounts: {
    transactions: number;
    payments: number;
    categories: number;
  };
  users: DryRunUserSummary[];
  issues: DryRunIssue[];
  summary: DryRunReportSummary;
}

const findDuplicateIds = (docs: RawLegacyDoc[]): Set<string> => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const doc of docs) {
    if (seen.has(doc.id)) duplicates.add(doc.id);
    seen.add(doc.id);
  }
  return duplicates;
};

const isNonIntegerAmount = (amount: unknown): { invalid: boolean; detail: string } => {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    return { invalid: true, detail: `amount inválido: ${String(amount)}` };
  }
  if (!Number.isInteger(amount)) {
    return { invalid: true, detail: `amount no entero: ${amount}` };
  }
  return { invalid: false, detail: "" };
};

// Plan §12.3 paso 3: "reportar usuarios, documentos, huérfanos, montos no
// enteros, categorías sin resolver y duplicados" — sin escribir nada. Opera
// sobre datos ya leídos (LegacyDataset), no sobre Firestore directamente,
// para que la misma lógica se pruebe con fixtures puras y se reutilice
// tanto contra el emulador como contra el Admin SDK real (scripts/migration).
export const buildDryRunReport = (dataset: LegacyDataset): DryRunReport => {
  const issues: DryRunIssue[] = [];
  const categoryIndex = buildCategoryIndex(dataset.categories);

  const userCounts = new Map<string, DryRunUserSummary>();
  const touchUser = (
    userId: string | undefined,
    field: "transactionCount" | "paymentCount" | "categoryCount"
  ) => {
    if (!userId) return;
    const entry =
      userCounts.get(userId) ??
      ({ userId, transactionCount: 0, paymentCount: 0, categoryCount: 0 } as DryRunUserSummary);
    entry[field] += 1;
    userCounts.set(userId, entry);
  };

  // ---- transactions -----------------------------------------------------
  const transactionDuplicates = findDuplicateIds(dataset.transactions);
  for (const doc of dataset.transactions) {
    const { data } = doc;
    const userId = typeof data.userId === "string" ? data.userId : undefined;
    touchUser(userId, "transactionCount");

    if (transactionDuplicates.has(doc.id)) {
      issues.push({
        collection: "transactions",
        docId: doc.id,
        userId,
        kind: "duplicateId",
        detail: `id duplicado en transactions: ${doc.id}`,
      });
    }

    if (!userId) {
      issues.push({
        collection: "transactions",
        docId: doc.id,
        kind: "orphan",
        detail: "documento sin userId",
      });
    }

    const amountCheck = isNonIntegerAmount(data.amount);
    if (amountCheck.invalid) {
      issues.push({
        collection: "transactions",
        docId: doc.id,
        userId,
        kind: "nonIntegerAmount",
        detail: amountCheck.detail,
      });
    }

    // La resolución de categoría requiere un dueño confiable: un documento
    // huérfano ya se reporta como tal arriba, y no se le suma un segundo
    // hallazgo de categoría "de otro usuario" solo porque no sabemos quién
    // es el suyo.
    if (userId) {
      const categoryId =
        typeof data.category === "string" ? data.category : undefined;
      const resolution = resolveCategoryReference(categoryId, userId, categoryIndex);
      if (!resolution.resolved) {
        issues.push({
          collection: "transactions",
          docId: doc.id,
          userId,
          kind: "unresolvedCategory",
          detail: resolution.reason,
        });
      }
    }

    // §12.2: "dayOfMonth/endDate incompletos → sin regla automática; pedir
    // confirmación". Solo aplica a costos "fijo" (los únicos que hoy
    // insinúan una recurrencia); una recurrencia completa necesita ambos.
    if (data.localTypeTransaction === "fijo") {
      const dayOfMonth = data.dayOfMonth;
      const endDate = data.endDate;
      if (dayOfMonth == null || endDate == null) {
        issues.push({
          collection: "transactions",
          docId: doc.id,
          userId,
          kind: "needsReview",
          detail: "recurrencia fija incompleta: falta dayOfMonth o endDate",
        });
      }
    }
  }

  // ---- payments -----------------------------------------------------------
  const paymentDuplicates = findDuplicateIds(dataset.payments);
  for (const doc of dataset.payments) {
    const { data } = doc;
    const userId = typeof data.userId === "string" ? data.userId : undefined;
    touchUser(userId, "paymentCount");

    if (paymentDuplicates.has(doc.id)) {
      issues.push({
        collection: "payments",
        docId: doc.id,
        userId,
        kind: "duplicateId",
        detail: `id duplicado en payments: ${doc.id}`,
      });
    }

    if (!userId) {
      issues.push({
        collection: "payments",
        docId: doc.id,
        kind: "orphan",
        detail: "documento sin userId",
      });
    }

    const amountCheck = isNonIntegerAmount(data.amount);
    if (amountCheck.invalid) {
      issues.push({
        collection: "payments",
        docId: doc.id,
        userId,
        kind: "nonIntegerAmount",
        detail: amountCheck.detail,
      });
    }

    const categories = Array.isArray(data.categories) ? data.categories : [];
    if (categories.length === 0) {
      issues.push({
        collection: "payments",
        docId: doc.id,
        userId,
        kind: "needsReview",
        detail: "sin categoría asignada",
      });
    } else if (categories.length > 1) {
      // §12.2: "varias categorías de Payment → categoría única o
      // unresolved; si hay varias, marcar needsReview" — decisión manual,
      // no automática.
      issues.push({
        collection: "payments",
        docId: doc.id,
        userId,
        kind: "needsReview",
        detail: `varias categorías (${categories.length}), requiere selección manual`,
      });
    } else if (userId) {
      const [only] = categories;
      const resolution = resolveCategoryReference(
        typeof only === "string" ? only : undefined,
        userId,
        categoryIndex
      );
      if (!resolution.resolved) {
        issues.push({
          collection: "payments",
          docId: doc.id,
          userId,
          kind: "unresolvedCategory",
          detail: resolution.reason,
        });
      }
    }
  }

  // ---- categories (documentos, no referencias) -----------------------------
  const categoryDuplicates = findDuplicateIds(dataset.categories);
  const seenNameType = new Map<string, string>();
  for (const doc of dataset.categories) {
    const { data } = doc;
    const userId = typeof data.userId === "string" ? data.userId : undefined;
    touchUser(userId, "categoryCount");

    if (categoryDuplicates.has(doc.id)) {
      issues.push({
        collection: "categories",
        docId: doc.id,
        userId,
        kind: "duplicateId",
        detail: `id duplicado en categories: ${doc.id}`,
      });
    }

    if (!userId) {
      issues.push({
        collection: "categories",
        docId: doc.id,
        kind: "orphan",
        detail: "documento sin userId",
      });
    }

    const name = typeof data.name === "string" ? data.name.trim().toLowerCase() : undefined;
    const type = data.type;
    if (userId && name && (type === "Ingreso" || type === "Gasto")) {
      const key = `${userId}|${name}|${type}`;
      const firstId = seenNameType.get(key);
      if (firstId && firstId !== doc.id) {
        issues.push({
          collection: "categories",
          docId: doc.id,
          userId,
          kind: "needsReview",
          detail: `nombre duplicado para el mismo usuario y tipo (también en ${firstId})`,
        });
      } else {
        seenNameType.set(key, doc.id);
      }
    }
  }

  const summary: DryRunReportSummary = {
    orphans: issues.filter((issue) => issue.kind === "orphan").length,
    nonIntegerAmounts: issues.filter((issue) => issue.kind === "nonIntegerAmount").length,
    unresolvedCategories: issues.filter((issue) => issue.kind === "unresolvedCategory").length,
    needsReview: issues.filter((issue) => issue.kind === "needsReview").length,
    duplicateIds: issues.filter((issue) => issue.kind === "duplicateId").length,
  };

  return {
    documentCounts: {
      transactions: dataset.transactions.length,
      payments: dataset.payments.length,
      categories: dataset.categories.length,
    },
    users: Array.from(userCounts.values()).sort((a, b) => a.userId.localeCompare(b.userId)),
    issues,
    summary,
  };
};
