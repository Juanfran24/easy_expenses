import { Account } from "../../models/Account";
import { FinanceTransaction } from "../../models/FinanceTransaction";
import { isUnassignedAccount } from "../accounts/accountHelpers";
import { Dashboard } from "./buildDashboard";

// La bienvenida reemplaza todo Inicio: solo cabe cuando no hay plata ni nada más que mostrar.
// Pásale datos ya cargados; una lista vacía por falta de red no significa «sin cuentas».
export const shouldWelcome = ({ accounts, transactions, dashboard }: {
  accounts: Account[];
  transactions: FinanceTransaction[];
  dashboard: Pick<Dashboard, "obligations" | "priorityGoal">;
}): boolean =>
  accounts.every((account) => isUnassignedAccount(account) && account.openingBalanceMinor === 0)
  && transactions.length === 0
  && dashboard.obligations.overdue.length === 0
  && dashboard.obligations.upcoming.length === 0
  && dashboard.priorityGoal === null;
