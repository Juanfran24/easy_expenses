import { Firestore, getFirestore } from "firebase-admin/firestore";
import {
  buildTransactionMigrationPlan,
  OwnerMigrationContextByOwner,
  TransactionMigrationCandidate,
  TransactionMigrationPlan,
  V2CategoryIndexEntry,
} from "../../src/features/migration/transactionMigrationPlan";
import { UNASSIGNED_ACCOUNT_ID } from "../../src/models/Account";
import { filterLegacyDatasetByUid } from "../../src/features/migration/legacyDocs";
import { getAdminApp } from "./adminApp";
import { ensureLegacyUserSpace } from "./ensureLegacyUserSpace";
import { fetchLegacyDataset } from "./fetchLegacyCollections";
import { fetchPersonalSpacesByOwner } from "./fetchPersonalSpaces";

export interface TransactionMigrationRunOptions {
  // false (default de la CLI): calcula qué pasaría sin escribir nada.
  // true: escribe de verdad en `spaces/{spaceId}/transactions`.
  apply: boolean;
  // S-05.8a (plan §12.3 paso 5), mismo criterio que
  // CategoryMigrationRunOptions.uid: acota el dataset a un solo usuario
  // antes de construir el plan.
  uid?: string;
}

export interface TransactionMigrationRunResult {
  plan: TransactionMigrationPlan;
  created: TransactionMigrationCandidate[];
  skippedAlreadyMigrated: TransactionMigrationCandidate[];
  writesPerformed: number;
}

// Contexto por dueño (moneda del espacio + categorías v2 ya migradas por
// S-05.2) que `buildTransactionMigrationPlan` necesita para resolver cada
// referencia de categoría. Solo incluye a los usuarios que ya tienen espacio
// personal — los demás quedan fuera del mapa a propósito, así el plan puro
// los reporta como `missingSpace` sin que este orquestador tenga que
// duplicar esa lógica.
const fetchContextByOwner = async (
  db: Firestore,
  spacesByOwner: Map<string, string>
): Promise<OwnerMigrationContextByOwner> => {
  const contextByOwner: OwnerMigrationContextByOwner = new Map();

  await Promise.all(
    Array.from(spacesByOwner.entries()).map(async ([ownerId, spaceId]) => {
      const [spaceDoc, categoriesSnapshot] = await Promise.all([
        db.collection("spaces").doc(spaceId).get(),
        db.collection("spaces").doc(spaceId).collection("categories").get(),
      ]);

      const baseCurrency = spaceDoc.data()?.baseCurrency;
      if (typeof baseCurrency !== "string" || baseCurrency.length === 0) return;

      const categories: V2CategoryIndexEntry[] = categoriesSnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          legacyId: typeof data.legacyId === "string" ? data.legacyId : undefined,
          name: typeof data.name === "string" ? data.name : "",
          type: data.type === "income" || data.type === "expense" ? data.type : "expense",
        };
      });

      contextByOwner.set(ownerId, { spaceBaseCurrency: baseCurrency, categories });
    })
  );

  return contextByOwner;
};

const fetchExistingTransactionLegacyIds = async (
  db: Firestore,
  spaceId: string
): Promise<Set<string>> => {
  const snapshot = await db.collection("spaces").doc(spaceId).collection("transactions").get();
  const legacyIds = new Set<string>();
  for (const doc of snapshot.docs) {
    const legacyId = doc.data().legacyId;
    if (typeof legacyId === "string") legacyIds.add(legacyId);
  }
  return legacyIds;
};

// Orquesta el plan puro (`buildTransactionMigrationPlan`) contra Firestore
// real (Admin SDK), mismo patrón que `applyCategoryMigration.ts` (S-05.2):
// resuelve el espacio y las categorías v2 ya migradas de cada usuario,
// comprueba idempotencia por `legacyId` y, solo si `apply: true`, escribe.
// Depende de que S-05.2 ya haya corrido contra el mismo proyecto — un
// usuario cuyas categorías no estén migradas todavía simplemente no
// resuelve ninguna, y sus transacciones caen en `unresolvedCategory`.
export const runTransactionMigration = async (
  options: TransactionMigrationRunOptions
): Promise<TransactionMigrationRunResult> => {
  // Mismo bootstrap y mismo criterio que runCategoryMigration (S-05.8b):
  // solo con uid acotado + apply real, y solo entonces.
  if (options.uid && options.apply) {
    await ensureLegacyUserSpace(options.uid);
  }
  const fullDataset = await fetchLegacyDataset();
  const dataset = options.uid
    ? filterLegacyDatasetByUid(fullDataset, options.uid)
    : fullDataset;
  const spacesByOwner = await fetchPersonalSpacesByOwner();
  const db = getFirestore(getAdminApp());
  const contextByOwner = await fetchContextByOwner(db, spacesByOwner);
  const plan = buildTransactionMigrationPlan(dataset, contextByOwner);

  const created: TransactionMigrationCandidate[] = [];
  const skippedAlreadyMigrated: TransactionMigrationCandidate[] = [];
  let writesPerformed = 0;

  const candidatesBySpace = new Map<string, TransactionMigrationCandidate[]>();
  for (const candidate of plan.candidates) {
    // Todo candidato viene de un dueño presente en contextByOwner (si no,
    // buildTransactionMigrationPlan ya lo reportó como missingSpace), así
    // que spacesByOwner siempre tiene su espacio.
    const spaceId = spacesByOwner.get(candidate.ownerUserId) as string;
    const list = candidatesBySpace.get(spaceId) ?? [];
    list.push(candidate);
    candidatesBySpace.set(spaceId, list);
  }

  for (const [spaceId, candidates] of candidatesBySpace) {
    const existingLegacyIds = await fetchExistingTransactionLegacyIds(db, spaceId);

    for (const candidate of candidates) {
      if (existingLegacyIds.has(candidate.legacyId)) {
        skippedAlreadyMigrated.push(candidate);
        continue;
      }

      created.push(candidate);
      if (options.apply) {
        const now = new Date();
        await db
          .collection("spaces")
          .doc(spaceId)
          .collection("transactions")
          .add({
            type: candidate.type,
            status: "posted",
            amountMinor: candidate.amountMinor,
            currency: candidate.currency,
            occurredAt: candidate.occurredAt,
            accountId: UNASSIGNED_ACCOUNT_ID,
            categoryId: candidate.categoryId,
            ...(candidate.payee !== undefined ? { payee: candidate.payee } : {}),
            ...(candidate.note !== undefined ? { note: candidate.note } : {}),
            ...(candidate.costNature !== undefined ? { costNature: candidate.costNature } : {}),
            ...(candidate.paymentMethod !== undefined ? { paymentMethod: candidate.paymentMethod } : {}),
            createdBy: candidate.ownerUserId,
            updatedBy: candidate.ownerUserId,
            createdAt: candidate.createdAt,
            updatedAt: candidate.updatedAt,
            legacyId: candidate.legacyId,
            migratedAt: now,
            schemaVersion: 2,
          });
        writesPerformed += 1;
      }
    }
  }

  return { plan, created, skippedAlreadyMigrated, writesPerformed };
};
