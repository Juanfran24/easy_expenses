import { Firestore, getFirestore } from "firebase-admin/firestore";
import {
  BillMigrationCandidate,
  BillMigrationPlan,
  buildBillMigrationPlan,
} from "../../src/features/migration/billMigrationPlan";
import { filterLegacyDatasetByUid } from "../../src/features/migration/legacyDocs";
import { getAdminApp } from "./adminApp";
import { ensureLegacyUserSpace } from "./ensureLegacyUserSpace";
import { fetchLegacyDataset } from "./fetchLegacyCollections";
import { fetchOwnerMigrationContext } from "./fetchOwnerMigrationContext";
import { fetchPersonalSpacesByOwner } from "./fetchPersonalSpaces";

export interface BillMigrationRunOptions {
  // false (default de la CLI): calcula qué pasaría sin escribir nada.
  // true: escribe de verdad en `spaces/{spaceId}/bills`/`billOccurrences`.
  apply: boolean;
  // S-05.8a (plan §12.3 paso 5), mismo criterio que
  // CategoryMigrationRunOptions.uid/TransactionMigrationRunOptions.uid.
  uid?: string;
}

export interface BillMigrationRunResult {
  plan: BillMigrationPlan;
  created: BillMigrationCandidate[];
  skippedAlreadyMigrated: BillMigrationCandidate[];
  writesPerformed: number;
}

// Idempotencia por Bill.legacyId (no BillOccurrence): ambos documentos de
// un mismo candidato se crean siempre juntos en el mismo batch (ver abajo),
// así que comprobar uno solo basta.
const fetchExistingBillLegacyIds = async (
  db: Firestore,
  spaceId: string
): Promise<Set<string>> => {
  const snapshot = await db.collection("spaces").doc(spaceId).collection("bills").get();
  const legacyIds = new Set<string>();
  for (const doc of snapshot.docs) {
    const legacyId = doc.data().legacyId;
    if (typeof legacyId === "string") legacyIds.add(legacyId);
  }
  return legacyIds;
};

// Orquesta el plan puro (`buildBillMigrationPlan`) contra Firestore real
// (Admin SDK), mismo patrón que `applyCategoryMigration.ts`/
// `applyTransactionMigration.ts`: resuelve el espacio y las categorías v2
// ya migradas de cada usuario, comprueba idempotencia por `legacyId` y,
// solo si `apply: true`, escribe. Depende de que S-05.2 ya haya corrido
// contra el mismo proyecto — un usuario cuyas categorías no estén migradas
// simplemente no resuelve ninguna, y sus pagos caen en `unresolvedCategory`.
// Cada candidato escribe un `Bill` y su `BillOccurrence` juntos, en el
// mismo `batch.commit()` (ADR-0011): nunca uno sin el otro, ni siquiera si
// el script se interrumpe a la mitad.
export const runBillMigration = async (
  options: BillMigrationRunOptions
): Promise<BillMigrationRunResult> => {
  // Mismo bootstrap y mismo criterio que runCategoryMigration/
  // runTransactionMigration (S-05.8b): solo con uid acotado + apply real.
  if (options.uid && options.apply) {
    await ensureLegacyUserSpace(options.uid);
  }
  const fullDataset = await fetchLegacyDataset();
  const dataset = options.uid
    ? filterLegacyDatasetByUid(fullDataset, options.uid)
    : fullDataset;
  const spacesByOwner = await fetchPersonalSpacesByOwner();
  const db = getFirestore(getAdminApp());
  const contextByOwner = await fetchOwnerMigrationContext(db, spacesByOwner);
  const plan = buildBillMigrationPlan(dataset, contextByOwner);

  const created: BillMigrationCandidate[] = [];
  const skippedAlreadyMigrated: BillMigrationCandidate[] = [];
  let writesPerformed = 0;

  const candidatesBySpace = new Map<string, BillMigrationCandidate[]>();
  for (const candidate of plan.candidates) {
    // Todo candidato viene de un dueño presente en contextByOwner (si no,
    // buildBillMigrationPlan ya lo reportó como missingSpace), así que
    // spacesByOwner siempre tiene su espacio.
    const spaceId = spacesByOwner.get(candidate.ownerUserId) as string;
    const list = candidatesBySpace.get(spaceId) ?? [];
    list.push(candidate);
    candidatesBySpace.set(spaceId, list);
  }

  for (const [spaceId, candidates] of candidatesBySpace) {
    const existingLegacyIds = await fetchExistingBillLegacyIds(db, spaceId);

    for (const candidate of candidates) {
      if (existingLegacyIds.has(candidate.legacyId)) {
        skippedAlreadyMigrated.push(candidate);
        continue;
      }

      created.push(candidate);
      if (options.apply) {
        const now = new Date();
        const billsCollection = db.collection("spaces").doc(spaceId).collection("bills");
        const occurrencesCollection = db
          .collection("spaces")
          .doc(spaceId)
          .collection("billOccurrences");
        const billRef = billsCollection.doc();
        const occurrenceRef = occurrencesCollection.doc();

        const batch = db.batch();
        batch.set(billRef, {
          name: candidate.name,
          defaultAmountMinor: candidate.amountMinor,
          currency: candidate.currency,
          categoryId: candidate.categoryId,
          // Plan §12.2: siempre null — `paymentSources` (categorías de
          // ingreso mal usadas) no permiten inferir una cuenta real.
          defaultAccountId: null,
          recurrence: null,
          reminderOffsetsDays: candidate.reminderOffsetsDays,
          timezone: candidate.timezone,
          active: true,
          legacyId: candidate.legacyId,
          migratedAt: now,
          createdBy: candidate.ownerUserId,
          createdAt: candidate.createdAt,
          updatedAt: candidate.updatedAt,
          schemaVersion: 2,
        });
        batch.set(occurrenceRef, {
          billId: billRef.id,
          dueAt: candidate.dueAt,
          amountMinor: candidate.amountMinor,
          status: candidate.status,
          ...(candidate.paidAt !== undefined ? { paidAt: candidate.paidAt } : {}),
          legacyId: candidate.legacyId,
          migratedAt: now,
          createdAt: candidate.createdAt,
          updatedAt: candidate.updatedAt,
          schemaVersion: 2,
        });
        await batch.commit();
        writesPerformed += 2;
      }
    }
  }

  return { plan, created, skippedAlreadyMigrated, writesPerformed };
};
