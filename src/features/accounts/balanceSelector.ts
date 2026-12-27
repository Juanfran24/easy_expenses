import { Account } from "../../models/Account";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { isAccountArchived, isUnassignedAccount } from "./accountHelpers";

// Plan §9.1: saldo = saldo inicial + ingresos publicados en la cuenta -
// gastos publicados desde la cuenta + transferencias recibidas -
// transferencias enviadas. Pendientes, obligaciones no pagadas (que por
// definición no tienen transacción vinculada todavía) y anulaciones no
// alteran el balance. La moneda del documento debe coincidir con la del
// espacio en v1 (§9.1); una transacción con otra moneda se ignora en vez de
// sumarse, en vez de confiar en que la escritura ya la filtró.
const flowForAccount = (transaction: FinanceTransaction, accountId: string): number => {
  if (transaction.status !== "posted") return 0;

  switch (transaction.type) {
    case "income":
      return transaction.accountId === accountId ? transaction.amountMinor : 0;
    case "expense":
      return transaction.accountId === accountId ? -transaction.amountMinor : 0;
    case "transfer": {
      let delta = 0;
      if (transaction.sourceAccountId === accountId) delta -= transaction.amountMinor;
      if (transaction.destinationAccountId === accountId) delta += transaction.amountMinor;
      return delta;
    }
  }
};

export const calculateAccountBalance = (
  account: Pick<Account, "id" | "currency" | "openingBalanceMinor">,
  transactions: FinanceTransaction[]
): number =>
  transactions
    .filter((transaction) => transaction.currency === account.currency)
    .reduce((balance, transaction) => balance + flowForAccount(transaction, account.id), account.openingBalanceMinor);

// Suma los balances de las cuentas que efectivamente cuentan para el total
// del espacio: ni archivadas ni marcadas fuera del total (`includeInTotal`,
// plan §9).
export const calculateSpaceBalance = (
  accounts: Account[],
  transactions: FinanceTransaction[]
): number =>
  accounts
    .filter((account) => account.includeInTotal && !isAccountArchived(account))
    .reduce((total, account) => total + calculateAccountBalance(account, transactions), 0);

// "Historial filtrado por cuenta": una transferencia aparece en el
// historial de ambas cuentas involucradas. Orden más reciente primero.
export const transactionsForAccount = (
  transactions: FinanceTransaction[],
  accountId: string
): FinanceTransaction[] =>
  transactions
    .filter(
      (transaction) =>
        transaction.accountId === accountId ||
        transaction.sourceAccountId === accountId ||
        transaction.destinationAccountId === accountId
    )
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

// La cuenta automática «Sin asignar» la crea la app: mientras esté vacía, la
// persona no la reconoce como suya y verla o contarla confunde.
export const accountsToShow = (
  accounts: Account[],
  transactions: FinanceTransaction[]
): Account[] =>
  accounts.filter(
    (account) =>
      !isUnassignedAccount(account) ||
      account.openingBalanceMinor !== 0 ||
      transactionsForAccount(transactions, account.id).length > 0
  );
