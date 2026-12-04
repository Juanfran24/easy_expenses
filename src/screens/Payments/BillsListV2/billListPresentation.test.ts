import { joinBillOccurrencesWithBills } from "@/src/features/bills/billGrouping";
import type { Bill, RecurrenceRule } from "@/src/models/Bill";
import type { BillOccurrence } from "@/src/models/BillOccurrence";
import { buildBillListSections, filterBillListSections, formatBillFrequency } from "./billListPresentation";

const now = new Date("2026-08-15T18:00:00Z");
const bill = (id: string, recurrence: Bill["recurrence"] = null): Bill => ({
  id,
  name: "Suscripción",
  defaultAmountMinor: 1_000,
  currency: "COP",
  categoryId: "entertainment",
  recurrence,
  reminderOffsetsDays: [],
  timezone: "America/Bogota",
  active: true,
  createdBy: "user",
  createdAt: now,
  updatedAt: now,
  schemaVersion: 2,
});
const occurrence = (
  id: string,
  billId: string,
  day: number,
  status: BillOccurrence["status"] = "scheduled",
  amountMinor = 1_000
): BillOccurrence => ({
  id,
  billId,
  dueAt: new Date(Date.UTC(2026, 7, day, 17)),
  amountMinor,
  status,
  createdAt: now,
  updatedAt: now,
  schemaVersion: 2,
});

const bills = [bill("a", { frequency: "monthly", interval: 2, startsAt: now }), bill("b"), bill("c"), bill("d")];
const occurrences = [
  occurrence("later", "a", 28),
  occurrence("skipped-may", "a", 2, "skipped"),
  occurrence("other-overdue", "b", 8),
  occurrence("second-overdue", "a", 10, "scheduled", 2_000),
  occurrence("paid-latest", "a", 11, "paid"),
  occurrence("today", "c", 15),
  occurrence("later-again", "d", 30),
  occurrence("least-overdue", "a", 7),
  occurrence("paid-oldest", "a", 1, "paid"),
  occurrence("next", "d", 16),
  occurrence("skipped-july", "a", 3, "skipped"),
];
const joined = joinBillOccurrencesWithBills(occurrences, bills, "America/Bogota", now);

it("elige por billId la pendiente más antigua y ordena por estado y vencimiento", () => {
  const { pending } = buildBillListSections(joined, bills);

  expect(pending.map(({ key, data }) => [key, data.map((row) => row.occurrence.id)])).toEqual([
    ["overdue", ["least-overdue", "other-overdue"]],
    ["due", ["today"]],
    ["scheduled", ["next"]],
  ]);
  const [first, second] = pending[0].data;
  expect(first.occurrence.billName).toBe(second.occurrence.billName);
  expect([first.overdueCount, second.overdueCount]).toEqual([2, 1]);
  expect(first.occurrence.amountMinor).toBe(1_000);
});

it("filtra por familia independientemente del intervalo y conserva todo el historial filtrado", () => {
  const { pending, history } = buildBillListSections(joined, bills);
  expect(filterBillListSections(pending, "monthly").flatMap(({ data }) => data)).toEqual([
    expect.objectContaining({ frequencyLabel: "Cada 2 meses", overdueCount: 2 }),
  ]);
  expect(filterBillListSections(pending, "weekly")).toEqual([]);
  expect(filterBillListSections(history, "monthly").map(({ key, data }) => [key, data.map(({ occurrence }) => occurrence.id)])).toEqual([
    ["paid", ["paid-oldest", "paid-latest"]],
    ["skipped", ["skipped-may", "skipped-july"]],
  ]);
});

it.each<[RecurrenceRule["frequency"], string, string]>([
  ["weekly", "Semanal", "Cada 2 semanas"],
  ["monthly", "Mensual", "Cada 2 meses"],
  ["yearly", "Anual", "Cada 2 años"],
])("describe la frecuencia %s y su intervalo", (frequency, singular, plural) => {
  expect(formatBillFrequency({ frequency, startsAt: now, interval: 1 })).toBe(singular);
  expect(formatBillFrequency({ frequency, startsAt: now, interval: 2 })).toBe(plural);
  expect(formatBillFrequency(null)).toBe("Sin repetición");
});
