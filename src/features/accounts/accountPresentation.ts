import { Account, AccountType } from "../../models/Account";

// Anexo §8.3: "cuentas activas agrupadas por tipo o en orden definido por
// el usuario" — el orden fijo aquí (efectivo, corriente, ahorro, billetera)
// es el que U-04.5 eligió para la lista nueva, en vez del reordenamiento
// manual por `sortOrder` que tenía la pantalla legada (decisión tomada con
// el usuario: agrupar por tipo, sin controles de mover arriba/abajo).
export const ACCOUNT_TYPE_ORDER: AccountType[] = ["cash", "checking", "savings", "wallet"];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: "Efectivo",
  checking: "Cuenta bancaria",
  savings: "Ahorro",
  wallet: "Billetera digital",
};

export const ACCOUNT_TYPE_OPTIONS = ACCOUNT_TYPE_ORDER.map((type) => ({
  label: ACCOUNT_TYPE_LABELS[type],
  value: type,
}));

export interface AccountGroup {
  type: AccountType;
  label: string;
  accounts: Account[];
}

// `sortOrder` sigue decidiendo el orden DENTRO de cada grupo de tipo — solo
// se retira el control manual de moverla entre grupos, no el campo en sí
// (que además ya alimenta `sortOrder: accounts.length` al crear una cuenta).
export const groupAccountsByType = (accounts: Account[]): AccountGroup[] =>
  ACCOUNT_TYPE_ORDER.map((type) => ({
    type,
    label: ACCOUNT_TYPE_LABELS[type],
    accounts: accounts.filter((account) => account.type === type).sort((a, b) => a.sortOrder - b.sortOrder),
  })).filter((group) => group.accounts.length > 0);
