import { FirebaseError } from "firebase/app";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  orderBy,
  query,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode, isSafeBalanceMinor } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import {
  Account,
  AccountType,
  UNASSIGNED_ACCOUNT_ID,
} from "../../../models/Account";
import { accountFromFirestore } from "../converters/account";
import { spaceFromFirestore } from "../converters/space";

export { UNASSIGNED_ACCOUNT_ID };

export interface NewAccountInput {
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  openingBalanceMinor: number;
  includeInTotal: boolean;
  sortOrder: number;
  color?: string;
}

export interface AccountUpdateInput {
  name?: string;
  color?: string;
  openingBalanceMinor?: number;
  includeInTotal?: boolean;
  sortOrder?: number;
  archivedAt?: Date | null;
}

// ADR-0003: mismo invariante de saldo que Money define para cuentas
// (isSafeBalanceMinor: entero seguro, >= 0) — se valida en la frontera de
// escritura, no solo en el converter de lectura, para fallar rápido con un
// mensaje legible antes de tocar Firestore.
const assertSafeBalance = (openingBalanceMinor: number | undefined) => {
  if (
    openingBalanceMinor !== undefined &&
    !isSafeBalanceMinor(openingBalanceMinor)
  ) {
    throw new Error(
      `Saldo inicial inválido: ${openingBalanceMinor}. Debe ser un entero mayor o igual a cero.`
    );
  }
};

export const listAccounts = async (spaceId: string): Promise<Account[]> => {
  const q = query(
    collection(database, "spaces", spaceId, "accounts"),
    orderBy("sortOrder", "asc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(accountFromFirestore);
};

// Primer lector puntual por id (a diferencia de `listAccounts`, que trae
// todas): S-05.4 lo necesita para resolver la cuenta real referenciada por
// una FinanceTransaction y validar sus invariantes (moneda, archivada) antes
// de escribir.
export const getAccount = async (spaceId: string, accountId: string): Promise<Account> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "accounts", accountId));
  if (!snapshot.exists()) {
    throw new Error(`Cuenta no encontrada: ${accountId}`);
  }
  return accountFromFirestore(snapshot);
};

export const createAccount = async (
  spaceId: string,
  uid: string,
  input: NewAccountInput
): Promise<Account> => {
  assertSafeBalance(input.openingBalanceMinor);

  const now = new Date();
  const payload = stripUndefined({
    ...input,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
  });

  const docRef = await addDoc(
    collection(database, "spaces", spaceId, "accounts"),
    payload
  );
  return { id: docRef.id, ...payload } as Account;
};

export const updateAccount = async (
  spaceId: string,
  accountId: string,
  patch: AccountUpdateInput
): Promise<{ id: string } & AccountUpdateInput & { updatedAt: Date }> => {
  assertSafeBalance(patch.openingBalanceMinor);

  const payload = stripUndefined({ ...patch, updatedAt: new Date() });
  await updateDoc(
    doc(database, "spaces", spaceId, "accounts", accountId),
    payload
  );
  return { id: accountId, ...payload };
};

// ADR-0004: "cada espacio recibe automáticamente una cuenta 'Sin asignar'
// (openingBalanceMinor: 0, includeInTotal: true) al crearse". Se resuelve
// aquí, no dentro de `ensurePersonalSpace` (spacesRepository): mantiene la
// responsabilidad de "qué es una cuenta por defecto" en este módulo.
// Crear solo si falta, sin reemplazar datos ni depender de que el espacio
// se haya creado en este mismo arranque.
export const ensureUnassignedAccount = async (
  spaceId: string,
  uid: string,
  db = database
): Promise<string> => {
  const accountRef = doc(
    db,
    "spaces",
    spaceId,
    "accounts",
    UNASSIGNED_ACCOUNT_ID
  );
  await runTransaction(db, async (tx) => {
    if ((await tx.get(accountRef)).exists()) return;

    const space = spaceFromFirestore(await tx.get(doc(db, "spaces", spaceId)));
    const now = new Date();
    tx.set(accountRef, {
      name: "Sin asignar",
      type: "cash",
      currency: space.baseCurrency,
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
  }).catch(async (error: unknown) => {
    // El commit perdedor puede evaluarse como update de campos inmutables.
    // Confirmar existencia en servidor sin intentar reemplazar la cuenta.
    if (!(error instanceof FirebaseError) || error.code !== "permission-denied") throw error;
    if (!(await getDocFromServer(accountRef)).exists()) throw error;
  });

  return UNASSIGNED_ACCOUNT_ID;
};
