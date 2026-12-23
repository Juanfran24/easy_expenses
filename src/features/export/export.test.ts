import { strFromU8, unzipSync } from "fflate";
import type { Account } from "../../models/Account";
import type { FinanceTransaction } from "../../models/FinanceTransaction";
import type { SpaceCategory } from "../../models/SpaceCategory";
import { buildMovementsExport, monthRange, yearRange, type ExportRange } from "./buildMovementsExport";
import { buildXlsx, type Cell } from "./xlsx";

const created = new Date("2026-01-01T12:00:00Z");
const account = (id: string, name: string, openingBalanceMinor = 0, extra: Partial<Account> = {}) =>
  ({ id, name, currency: "COP", openingBalanceMinor, createdAt: created, ...extra }) as Account;
const transaction = (id: string, at: string, extra: Partial<FinanceTransaction>) =>
  ({ id, status: "posted", currency: "COP", occurredAt: new Date(at), accountId: "cash", ...extra }) as FinanceTransaction;

const accounts = [account("unassigned", "Sin asignar"), account("cash", "Efectivo", 100_000), account("bank", "Nequi")];
const categories = [{ id: "food", name: "Mercado" }, { id: "pay", name: "Salario" }] as SpaceCategory[];
const transactions = [
  // 31 December, 9:30 p. m. in Bogotá, although it is already January in UTC.
  transaction("late", "2027-01-01T02:30:00Z", { type: "expense", amountMinor: 40_000, categoryId: "food", payee: "Tienda", note: "=1+1" }),
  transaction("pay", "2026-11-05T15:00:00Z", { type: "income", amountMinor: 900_000, categoryId: "pay", accountId: "bank" }),
  transaction("move", "2026-12-10T15:00:00Z", { type: "transfer", amountMinor: 200_000, accountId: undefined, sourceAccountId: "bank", destinationAccountId: "cash" }),
  transaction("void", "2026-12-11T15:00:00Z", { type: "expense", amountMinor: 77_777, status: "void" }),
  transaction("next", "2027-01-10T15:00:00Z", { type: "expense", amountMinor: 5_000, categoryId: "gone" }),
];
const build = (range: ExportRange, extra = {}) => buildMovementsExport({
  transactions, accounts, categories, currency: "COP", timezone: "America/Bogota", range, todayKey: "2027-02-01", ...extra,
});
const plain = (rows: Cell[][]) => rows.map((row) => row.map((cell) => typeof cell === "object" ? cell.value : cell));

it("exporta el mes civil del espacio, en orden y sin anulados", () => {
  const { sheets: [movements], count, fileName } = build(monthRange("2026-12"));
  expect(fileName).toBe("easy-expenses-2026-12.xlsx");
  expect(count).toBe(2);
  expect(plain(movements.rows).slice(1)).toEqual([
    [46_366, 600 / 1440, "Transferencia", undefined, undefined, "Nequi", "Efectivo", 200_000, undefined],
    [46_387, 1290 / 1440, "Gasto", "Tienda", "Mercado", "Efectivo", undefined, -40_000, "=1+1"],
  ]);
});

it("el resumen del año trae meses, categorías y el saldo de cada cuenta al cierre", () => {
  const { sheets: [, summary], fileName } = build(yearRange(2026));
  expect(fileName).toBe("easy-expenses-2026.xlsx");
  const rows = plain(summary.rows);
  expect(rows).toEqual(expect.arrayContaining([
    ["Ingresos", 900_000], ["Gastos", 40_000], ["Balance", 860_000],
    ["Noviembre de 2026", 900_000, 0, 900_000], ["Diciembre de 2026", 0, 40_000, -40_000],
    ["Salario", 900_000], ["Mercado", 40_000],
    ["Saldo de las cuentas al 31 dic. 2026", "COP"], ["Efectivo", 260_000], ["Nequi", 700_000], ["Total en cuentas", 960_000],
  ]));
  expect(rows.map(([name]) => name)).not.toContain("Sin asignar");
});

it("un rango propio incluye los dos días y nombra lo que ya no existe", () => {
  const { sheets: [movements], fileName } = build({ from: "2026-12-31", to: "2027-01-10" });
  expect(fileName).toBe("easy-expenses-2026-12-31-a-2027-01-10.xlsx");
  expect(plain(movements.rows).slice(1).map((row) => [row[4], row[7]])).toEqual([["Mercado", -40_000], ["Sin categoría", -5_000]]);
});

it("si el periodo no ha terminado usa el saldo de hoy, y omite cuentas creadas después del cierre", () => {
  const later = account("new", "Nueva", 1_000, { createdAt: new Date("2027-01-15T12:00:00Z") });
  const current = plain(build(yearRange(2027), { todayKey: "2027-01-05", accounts: [...accounts, later] }).sheets[1].rows);
  expect(current).toContainEqual(["Saldo de las cuentas al 5 ene. 2027", "COP"]);
  expect(current).toContainEqual(["Efectivo", 260_000]);
  expect(current.map(([name]) => name)).not.toContain("Nueva");
});

it("escribe centavos en las monedas que los usan", () => {
  const usd = build(monthRange("2026-12"), {
    currency: "USD", transactions: [transaction("usd", "2026-12-02T15:00:00Z", { type: "expense", amountMinor: 1_050, currency: "USD" })],
  });
  expect(usd.decimals).toBe(2);
  expect(plain(usd.sheets[0].rows)[1][7]).toBe(-10.5);
});

it("genera un libro de Excel con números, fechas y texto escapado", () => {
  const bytes = buildXlsx([{ name: "A & B", widths: [10, 10], table: true, rows: [
    [{ value: "Nota", style: "header" }, "x"], [{ value: 46_366, style: "date" }, "<Café> & \"té\"\u0001 =SUM(A1)"],
  ] }], 0);
  const files = unzipSync(bytes);
  expect(Object.keys(files)).toEqual(expect.arrayContaining(["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml"]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain('<c r="A2" s="3"><v>46366</v></c>');
  expect(sheet).toContain("&lt;Café&gt; &amp; &quot;té&quot; =SUM(A1)</t>");
  expect(sheet).not.toContain("<f>");
  expect(strFromU8(files["xl/workbook.xml"])).toContain('name="A &amp; B"');
});
