import { groupBillOccurrences, type BillOccurrenceWithBill } from "@/src/features/bills/billGrouping";
import type { Bill, RecurrenceRule } from "@/src/models/Bill";

type FrequencyFamily = "none" | RecurrenceRule["frequency"];
export type FrequencyFilter = "all" | FrequencyFamily;
export type BillListView = "pending" | "history";

export const FREQUENCY_FILTERS = {
  all: "Todas",
  none: "Sin repetición",
  weekly: "Semanal",
  monthly: "Mensual",
  yearly: "Anual",
} satisfies Record<FrequencyFilter, string>;

const intervalUnits: Record<RecurrenceRule["frequency"], string> = {
  weekly: "semanas",
  monthly: "meses",
  yearly: "años",
};

export const formatBillFrequency = (recurrence: Bill["recurrence"]): string => {
  if (!recurrence) return FREQUENCY_FILTERS.none;
  return recurrence.interval > 1
    ? `Cada ${recurrence.interval} ${intervalUnits[recurrence.frequency]}`
    : FREQUENCY_FILTERS[recurrence.frequency];
};

export interface BillListRow {
  occurrence: BillOccurrenceWithBill;
  frequencyFamily: FrequencyFamily;
  frequencyLabel?: string;
  overdueCount: number;
}

interface BillListSection {
  key: string;
  title: string;
  data: BillListRow[];
}

export const buildBillListSections = (
  items: BillOccurrenceWithBill[],
  bills: Bill[]
): Record<BillListView, BillListSection[]> => {
  const groups = groupBillOccurrences(items);
  const recurrenceById = new Map(bills.map((bill) => [bill.id, bill.recurrence]));
  const toRow = (occurrence: BillOccurrenceWithBill, overdueCount = 0): BillListRow => {
    const recurrence = recurrenceById.get(occurrence.billId) ?? null;
    return {
      occurrence,
      frequencyFamily: recurrence?.frequency ?? "none",
      frequencyLabel: recurrence ? formatBillFrequency(recurrence) : undefined,
      overdueCount,
    };
  };

  const overdueByBill = new Map<string, number>();
  for (const { billId } of groups.overdue) {
    overdueByBill.set(billId, (overdueByBill.get(billId) ?? 0) + 1);
  }

  // El agrupador existente ya ordena cada estado por vencimiento. Solo la
  // primera ocurrencia pendiente de cada Bill se convierte en una tarjeta.
  const shownBillIds = new Set<string>();
  const pendingSection = (key: "overdue" | "due" | "scheduled", title: string): BillListSection => {
    const data: BillListRow[] = [];
    for (const occurrence of groups[key]) {
      if (shownBillIds.has(occurrence.billId)) continue;
      shownBillIds.add(occurrence.billId);
      data.push(toRow(occurrence, overdueByBill.get(occurrence.billId)));
    }
    return { key, title, data };
  };

  return {
    pending: [
      pendingSection("overdue", "Vencidos"),
      pendingSection("due", "Para hoy"),
      pendingSection("scheduled", "Próximos"),
    ],
    history: [
      { key: "paid", title: "Pagados", data: groups.paid.map((occurrence) => toRow(occurrence)) },
      { key: "skipped", title: "Omitidos", data: groups.skipped.map((occurrence) => toRow(occurrence)) },
    ],
  };
};

export const filterBillListSections = (
  sections: BillListSection[],
  filter: FrequencyFilter
): BillListSection[] =>
  sections
    .map((section) => filter === "all" ? section : {
      ...section,
      data: section.data.filter((row) => row.frequencyFamily === filter),
    })
    .filter((section) => section.data.length > 0);
