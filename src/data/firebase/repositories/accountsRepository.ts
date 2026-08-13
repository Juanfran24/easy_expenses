import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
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
import { getSpace } from "./spacesRepository";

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
// responsabilidad de "qué es una cuenta por defecto" en este módulo, y al
// ser idempotente por su cuenta (getDoc por id determinista antes de
// escribir) también repara un espacio ya existente que no la tuviera, sin
// depender de que la creación del espacio y la de la cuenta ocurran en el
// mismo batch atómico.
export const ensureUnassignedAccount = async (
  spaceId: string,
  uid: string
): Promise<string> => {
  const accountRef = doc(
    database,
    "spaces",
    spaceId,
    "accounts",
    UNASSIGNED_ACCOUNT_ID
  );
  const snapshot = await getDoc(accountRef);
  if (snapshot.exists()) {
    return UNASSIGNED_ACCOUNT_ID;
  }

  const space = await getSpace(spaceId);
  const now = new Date();
  await setDoc(accountRef, {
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

  return UNASSIGNED_ACCOUNT_ID;
};
