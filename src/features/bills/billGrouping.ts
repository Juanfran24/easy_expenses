import { CurrencyCode } from "../../domain/money";
import { Bill } from "../../models/Bill";
import { BillOccurrence, BillOccurrenceEffectiveStatus } from "../../models/BillOccurrence";
import { deriveBillOccurrenceEffectiveStatus } from "./billInvariants";

// S-06.3: una ocurrencia no lleva nombre/moneda/categoría/cuenta propios
// (plan §9 — esos campos viven en su `Bill`); la pantalla necesita ambos
// documentos juntos para pintar una fila.
export interface BillOccurrenceWithBill extends BillOccurrence {
  billName: string;
  currency: CurrencyCode;
  categoryId: string;
  defaultAccountId?: string | null;
  effectiveStatus: BillOccurrenceEffectiveStatus;
}

// Anexo §8.5: los 5 grupos de la pantalla ("Vencidas, Próximas, Futuras,
// Pagadas y Omitidas") mapean 1:1 contra los 5 valores de
// `BillOccurrenceEffectiveStatus` — no hay un umbral de días ("vence esta
// semana") definido en ningún lado del plan ni de billInvariants.ts, así
// que "Próximas" es exactamente "due" (vence hoy) y "Futuras" es
// exactamente "scheduled" (programada, todavía no vence). El resumen de
// cabecera del anexo ("vencido, vence esta semana, total próximo") sí
// necesitaría ese umbral nuevo y queda fuera de esta sesión.
export type BillGroupKey = BillOccurrenceEffectiveStatus;

export const BILL_GROUP_ORDER: BillGroupKey[] = [
  "overdue",
  "due",
  "scheduled",
  "paid",
  "skipped",
];

export const BILL_GROUP_LABELS: Record<BillGroupKey, string> = {
  overdue: "Vencidas",
  due: "Próximas",
  scheduled: "Futuras",
  paid: "Pagadas",
  skipped: "Omitidas",
};

// Cruza cada ocurrencia con su Bill (para nombre/moneda/categoría/cuenta) y
// calcula su estado efectivo en la zona horaria del espacio. Una ocurrencia
// cuyo Bill todavía no llegó (dos queries independientes en vuelo) se
// descarta en vez de reventar — la pantalla ya espera a que ambas
// terminen de cargar antes de llamar a esto, así que en régimen estable
// nunca debería quedar ninguna fuera.
export const joinBillOccurrencesWithBills = (
  occurrences: BillOccurrence[],
  bills: Bill[],
  timezone: string,
  now: Date = new Date()
): BillOccurrenceWithBill[] => {
  const billsById = new Map(bills.map((bill) => [bill.id, bill]));

  return occurrences.reduce<BillOccurrenceWithBill[]>((acc, occurrence) => {
    const bill = billsById.get(occurrence.billId);
    if (!bill) return acc;

    acc.push({
      ...occurrence,
      billName: bill.name,
      currency: bill.currency,
      categoryId: bill.categoryId,
      defaultAccountId: bill.defaultAccountId,
      effectiveStatus: deriveBillOccurrenceEffectiveStatus(occurrence, timezone, now),
    });
    return acc;
  }, []);
};

export const groupBillOccurrences = (
  items: BillOccurrenceWithBill[]
): Record<BillGroupKey, BillOccurrenceWithBill[]> => {
  const groups = BILL_GROUP_ORDER.reduce(
    (acc, key) => ({ ...acc, [key]: [] as BillOccurrenceWithBill[] }),
    {} as Record<BillGroupKey, BillOccurrenceWithBill[]>
  );

  items.forEach((item) => {
    groups[item.effectiveStatus].push(item);
  });

  BILL_GROUP_ORDER.forEach((key) => {
    groups[key].sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  });

  return groups;
};
