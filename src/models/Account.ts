import { CurrencyCode } from "../domain/money";

// ADR-0004: v1 solo admite cuentas de activo. Ningún tipo de pasivo
// (crédito, préstamo, inversión) hasta que exista esa semántica.
export type AccountType = "cash" | "checking" | "savings" | "wallet";

// Id determinista de la cuenta "Sin asignar" que todo espacio recibe al
// crearse (ADR-0004). Vive en este archivo (sin imports de Firebase) para
// que tanto el repositorio (data/firebase) como los helpers puros de
// features/accounts puedan importarlo sin arrastrar la inicialización real
// de Firestore/Auth a las pruebas del proyecto "domain".
export const UNASSIGNED_ACCOUNT_ID = "unassigned";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: CurrencyCode;
  openingBalanceMinor: number;
  includeInTotal: boolean;
  sortOrder: number;
  color?: string;
  archivedAt?: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}
