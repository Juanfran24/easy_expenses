import type { Account } from "../../models/Account";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import type { FinanceTransaction } from "../../models/FinanceTransaction";
import type { SavingsGoal } from "../../models/SavingsGoal";
import { buildDashboard, type BuildDashboardParams } from "./buildDashboard";
import { shouldWelcome } from "./shouldWelcome";

const NOW = new Date("2026-08-10T15:00:00Z");
const automatic = { id: "unassigned", name: "Sin asignar", currency: "COP", openingBalanceMinor: 0, includeInTotal: true, sortOrder: 0 } as Account;
const expense = {
  id: "tx-1", type: "expense", status: "posted", amountMinor: 5_000, currency: "COP", accountId: "unassigned",
  occurredAt: new Date("2026-05-10T15:00:00Z"),
} as FinanceTransaction;

const welcome = (data: Partial<BuildDashboardParams>) => {
  const params = { periodKey: "2026-08", timezone: "America/Bogota", now: NOW, accounts: [automatic], transactions: [], budgets: [], billOccurrences: [], bills: [], ...data };
  return shouldWelcome({ accounts: params.accounts, transactions: params.transactions, dashboard: buildDashboard(params) });
};

it.each([
  ["solo existe la cuenta automática", [automatic]],
  ["la cuenta automática tiene otro nombre", [{ ...automatic, name: "Mi plata" }]],
  ["todavía no se ha creado ninguna", []],
])("da la bienvenida si %s", (_case, accounts) => {
  expect(welcome({ accounts })).toBe(true);
});

it.each([
  ["una cuenta propia, aunque se llame «Sin asignar»", { accounts: [automatic, { ...automatic, id: "acc-1" }] }],
  ["una cuenta propia archivada", { accounts: [automatic, { ...automatic, id: "acc-1", archivedAt: NOW }] }],
  ["saldo en la cuenta automática", { accounts: [{ ...automatic, openingBalanceMinor: 20_000 }] }],
  ["un movimiento de otro mes en la cuenta automática", { transactions: [expense] }],
  ["un pago vencido", {
    bills: [{ id: "bill-1", name: "Arriendo", currency: "COP", categoryId: "cat-1", recurrence: null } as Bill],
    billOccurrences: [{ id: "occ-1", billId: "bill-1", dueAt: new Date("2026-08-01T15:00:00Z"), amountMinor: 1, status: "scheduled" } as BillOccurrence],
  }],
  ["una meta activa", { savingsGoals: [{ id: "goal-1", targetAmountMinor: 100, currency: "COP", status: "active", createdAt: NOW } as SavingsGoal] }],
])("no la da con %s: Inicio dejaría de mostrarlo", (_case, data) => {
  expect(welcome(data)).toBe(false);
});
