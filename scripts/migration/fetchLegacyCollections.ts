import { getFirestore } from "firebase-admin/firestore";
import { LegacyDataset, RawLegacyDoc } from "../../src/features/migration/legacyDocs";
import { getAdminApp } from "./adminApp";

const LEGACY_COLLECTIONS = ["transactions", "payments", "categories"] as const;

const fetchCollection = async (name: string): Promise<RawLegacyDoc[]> => {
  const db = getFirestore(getAdminApp());
  const snapshot = await db.collection(name).get();
  return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
};

// Lectura cross-user real: el Admin SDK ignora las Firestore Security
// Rules, así que esto ve TODAS las colecciones legado de TODOS los
// usuarios, no solo las de quien esté autenticado (a diferencia del resto
// de la app, que usa el SDK cliente). Es la única operación que este
// script realiza contra Firestore — nunca llama a `set`/`update`/`delete`.
export const fetchLegacyDataset = async (): Promise<LegacyDataset> => {
  const [transactions, payments, categories] = await Promise.all(
    LEGACY_COLLECTIONS.map(fetchCollection)
  );
  return { transactions, payments, categories };
};
