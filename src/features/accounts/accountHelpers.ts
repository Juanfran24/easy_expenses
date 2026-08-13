import { Account, UNASSIGNED_ACCOUNT_ID } from "../../models/Account";

// Mismo patrón que src/utils#isDefaultCategory: la cuenta "Sin asignar" se
// identifica por su id determinista (no por nombre, que sí podría
// duplicarse o cambiar) y queda protegida en la UI — no se archiva ni se
// edita su tipo, porque es el destino de respaldo que ADR-0004 exige que
// todo espacio tenga siempre disponible.
export const isUnassignedAccount = (account: Account): boolean =>
  account.id === UNASSIGNED_ACCOUNT_ID;

export const isAccountArchived = (account: Account): boolean =>
  !!account.archivedAt;

// Plan §9.1: "una cuenta o categoría archivada se puede leer en históricos,
// pero no seleccionar en registros nuevos" (mismo criterio que
// src/utils#selectableCategories). `keepIds` conserva en la lista una
// cuenta ya archivada si el registro que se está editando la tiene
// asignada, para que el campo no quede en blanco.
export const selectableAccounts = (
  accounts: Account[],
  keepIds: string[] = []
): Account[] =>
  accounts.filter(
    (account) => !isAccountArchived(account) || keepIds.includes(account.id)
  );
