import { APP_NAME } from "@/src/config/brand";
import { getCurrencyExponent, type CurrencyCode } from "../../domain/money";
import type { Account } from "../../models/Account";
import type { FinanceTransaction } from "../../models/FinanceTransaction";
import type { SpaceCategory } from "../../models/SpaceCategory";
import { formatDay, monthName } from "../../utils/dateFormat";
import { isAccountArchived, isUnassignedAccount } from "../accounts/accountHelpers";
import { calculateAccountBalance } from "../accounts/balanceSelector";
import type { Cell, Sheet } from "./xlsx";

/** Both days included, as «2026-12-31» in the space's time zone. */
export interface ExportRange { from: string; to: string }

export const monthRange = (periodKey: string): ExportRange => {
  const [year, month] = periodKey.split("-").map(Number);
  return { from: `${periodKey}-01`, to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) };
};
export const yearRange = (year: number): ExportRange => ({ from: `${year}-01-01`, to: `${year}-12-31` });

/** «2026-12», «2026» or «2026-01-15-a-2026-03-02». */
const rangeName = ({ from, to }: ExportRange) => {
  const month = from.slice(0, 7);
  if (monthRange(month).from === from && monthRange(month).to === to) return month;
  const year = from.slice(0, 4);
  return from === `${year}-01-01` && to === `${year}-12-31` ? year : `${from}-a-${to}`;
};

const TYPES = { income: "Ingreso", expense: "Gasto", transfer: "Transferencia" } as const;
const day = (key: string) => formatDay(new Date(`${key}T12:00:00Z`), "UTC");
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const buildMovementsExport = ({ transactions, accounts, categories, currency, timezone, range, todayKey }: {
  /** The whole history: balances at the end of the range need what came before it. */
  transactions: FinanceTransaction[];
  accounts: Account[];
  categories: SpaceCategory[];
  currency: CurrencyCode;
  timezone: string;
  range: ExportRange;
  todayKey: string;
}): { sheets: Sheet[]; decimals: number; fileName: string; count: number } => {
  const decimals = getCurrencyExponent(currency);
  const amount = (minor: number) => minor / 10 ** decimals;
  // One formatter for all: creating it for every movement is slow on the phone.
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const civil = (date: Date) => {
    const part = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, value]));
    return { key: `${part.year}-${part.month}-${part.day}`, minutes: (Number(part.hour) % 24) * 60 + Number(part.minute) };
  };

  // Voided and pending movements change no balance, so they stay out of the file.
  const posted = transactions
    .filter(({ status, currency: own }) => status === "posted" && own === currency)
    .map((transaction) => ({ transaction, ...civil(transaction.occurredAt) }))
    .sort((a, b) => a.transaction.occurredAt.getTime() - b.transaction.occurredAt.getTime());
  const included = posted.filter(({ key }) => key >= range.from && key <= range.to);

  const accountName = new Map(accounts.map(({ id, name }) => [id, name]));
  const categoryName = new Map(categories.map(({ id, name }) => [id, name]));
  const nameOfAccount = (id?: string) => (id && accountName.get(id)) || "Sin cuenta";
  const nameOfCategory = (id?: string) => (id && categoryName.get(id)) || "Sin categoría";
  const header = (text: string): Cell => ({ value: text, style: "header" });
  const headerRight = (text: string): Cell => ({ value: text, style: "headerRight" });
  const money = (minor: number, bold = false): Cell => ({ value: amount(minor), style: bold ? "boldMoney" : "money" });
  const bold = (text: string): Cell => ({ value: text, style: "bold" });

  const movements: Sheet = {
    name: "Movimientos",
    table: true,
    widths: [12, 12, 14, 26, 20, 20, 20, 16, 36],
    rows: [
      [header("Fecha"), header("Hora"), header("Tipo"), header("Dónde o quién"), header("Categoría"), header("Cuenta"), header("Hacia"), headerRight(`Monto (${currency})`), header("Nota")],
      ...included.map(({ transaction, key, minutes }): Cell[] => {
        const transfer = transaction.type === "transfer";
        return [
          // Excel counts days since 1900; 25569 is 1 January 1970.
          { value: Date.parse(`${key}T00:00:00Z`) / 86_400_000 + 25_569, style: "date" },
          { value: minutes / 1440, style: "time" },
          TYPES[transaction.type],
          transaction.payee || undefined,
          transfer ? undefined : nameOfCategory(transaction.categoryId),
          nameOfAccount(transfer ? transaction.sourceAccountId : transaction.accountId),
          transfer ? nameOfAccount(transaction.destinationAccountId) : undefined,
          money(transaction.type === "expense" ? -transaction.amountMinor : transaction.amountMinor),
          transaction.note || undefined,
        ];
      }),
    ],
  };

  const total = (type: "income" | "expense", month?: string) => included.reduce((sum, { transaction, key }) =>
    transaction.type === type && (!month || key.startsWith(month)) ? sum + transaction.amountMinor : sum, 0);
  const byCategory = (type: "income" | "expense"): Cell[][] => {
    const totals = new Map<string, number>();
    for (const { transaction } of included) {
      if (transaction.type !== type) continue;
      const name = nameOfCategory(transaction.categoryId);
      totals.set(name, (totals.get(name) ?? 0) + transaction.amountMinor);
    }
    return [...totals].sort((a, b) => b[1] - a[1]).map(([name, minor]) => [name, money(minor)]);
  };
  const section = (title: string, rows: Cell[][]): Cell[][] => rows.length ? [[], [header(title), headerRight(currency)], ...rows] : [];

  const months: string[] = [];
  for (let month = range.from.slice(0, 7); month <= range.to.slice(0, 7);) {
    months.push(month);
    const [year, number] = month.split("-").map(Number);
    month = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
  }
  const monthRows = months.filter((month) => included.some(({ key }) => key.startsWith(month)));

  // In a range that has not ended, the balance is today's.
  const closing = range.to < todayKey ? range.to : todayKey;
  const untilClosing = posted.filter(({ key }) => key <= closing).map(({ transaction }) => transaction);
  const balances = accounts
    // An account opened later did not exist yet, unless it has earlier movements.
    .filter((account) => account.currency === currency && (civil(account.createdAt).key <= closing
      || untilClosing.some(({ accountId, sourceAccountId, destinationAccountId }) => [accountId, sourceAccountId, destinationAccountId].includes(account.id))))
    .map((account) => ({ name: account.name, optional: isAccountArchived(account) || isUnassignedAccount(account), minor: calculateAccountBalance(account, untilClosing) }))
    .filter(({ optional, minor }) => !optional || minor !== 0);

  const summary: Sheet = {
    name: "Resumen",
    widths: [38, 18, 18, 18],
    rows: [
      [bold(range.from === range.to ? day(range.from) : `${day(range.from)} a ${day(range.to)}`)],
      [],
      [header("Totales"), headerRight(currency)],
      ["Ingresos", money(total("income"))],
      ["Gastos", money(total("expense"))],
      [bold("Balance"), money(total("income") - total("expense"), true)],
      ...(months.length > 1 ? [
        [], [header("Por mes"), headerRight("Ingresos"), headerRight("Gastos"), headerRight("Balance")],
        ...monthRows.map((month): Cell[] => {
          const income = total("income", month); const expense = total("expense", month);
          return [`${capitalize(monthName(month))} de ${month.slice(0, 4)}`, money(income), money(expense), money(income - expense)];
        }),
      ] : []),
      ...section("Ingresos por categoría", byCategory("income")),
      ...section("Gastos por categoría", byCategory("expense")),
      ...section(`Saldo de las cuentas al ${day(closing)}`, balances.map(({ name, minor }) => [name, money(minor)])),
      ...(balances.length ? [[bold("Total en cuentas"), money(balances.reduce((sum, { minor }) => sum + minor, 0), true)]] : []),
      [],
      [{ value: "Las transferencias entre tus cuentas no suman como ingreso ni como gasto.", style: "note" }],
      [{ value: `Calculado con lo registrado en ${APP_NAME}. No reemplaza los certificados de tus bancos.`, style: "note" }],
    ],
  };

  return { sheets: [movements, summary], decimals, count: included.length, fileName: `platario-${rangeName(range)}.xlsx` };
};
