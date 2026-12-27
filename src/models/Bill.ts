import { CurrencyCode } from "../domain/money";

// Plan §9: `RecurrenceRule` embebida en `Bill.recurrence` (repetición propia
// de la obligación) — distinta de `RecurringRule` (PR-07,
// `spaces/{spaceId}/recurringRules`), que es un documento aparte para
// ingresos/gastos recurrentes que no son facturas. Ambas comparten forma de
// regla, pero esta vive dentro del propio `Bill`, no en su propia colección.
export interface RecurrenceRule {
  frequency: "weekly" | "monthly" | "yearly";
  interval: number;
  weekday?: number;
  dayOfMonth?: number;
  startsAt: Date;
  endsAt?: Date | null;
  count?: number | null;
}

// Plan §9/§8.3: modelo objetivo de PR-06 (S-06.1). Reemplaza `Payment`
// (src/models/Payment.ts, v1) — la migración de los documentos existentes es
// S-06.2, no esta sesión.
export interface Bill {
  id: string;
  name: string;
  defaultAmountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  defaultAccountId?: string | null;
  recurrence: RecurrenceRule | null;
  reminderOffsetsDays: number[];
  timezone: string;
  active: boolean;
  householdRevision?: number;
  note?: string;
  // S-06.2 (mismo patrón aditivo que ADR-0008/ADR-0009): el plan §9 no
  // incluye estos campos en la forma "objetivo" de Bill, pero §12.1 exige
  // auditabilidad y la idempotencia de la migración de Payments necesita
  // poder identificar qué documento legado originó cada Bill. Ausentes en
  // cualquier obligación creada directamente en v2 (S-06.1 en adelante).
  legacyId?: string;
  migratedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

// Versión de RecurrenceRule/Bill con fechas como string ISO, para pasar una
// obligación por parámetros de navegación al editarla — React Navigation
// solo admite datos serializables, mismo patrón que
// models/FinanceTransaction.ts#SerializedFinanceTransaction (S-05.7).
export type SerializedRecurrenceRule = Omit<RecurrenceRule, "startsAt" | "endsAt"> & {
  startsAt: string;
  endsAt?: string | null;
};

export type SerializedBill = Omit<
  Bill,
  "recurrence" | "migratedAt" | "createdAt" | "updatedAt"
> & {
  recurrence: SerializedRecurrenceRule | null;
  migratedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const serializeBill = (bill: Bill): SerializedBill => ({
  ...bill,
  recurrence: bill.recurrence
    ? {
        ...bill.recurrence,
        startsAt: bill.recurrence.startsAt.toISOString(),
        endsAt:
          bill.recurrence.endsAt == null ? bill.recurrence.endsAt : bill.recurrence.endsAt.toISOString(),
      }
    : null,
  migratedAt: bill.migratedAt?.toISOString(),
  createdAt: bill.createdAt.toISOString(),
  updatedAt: bill.updatedAt.toISOString(),
});

export const deserializeBill = (bill: SerializedBill): Bill => ({
  ...bill,
  recurrence: bill.recurrence
    ? {
        ...bill.recurrence,
        startsAt: new Date(bill.recurrence.startsAt),
        endsAt: bill.recurrence.endsAt == null ? bill.recurrence.endsAt : new Date(bill.recurrence.endsAt),
      }
    : null,
  migratedAt: bill.migratedAt ? new Date(bill.migratedAt) : undefined,
  createdAt: new Date(bill.createdAt),
  updatedAt: new Date(bill.updatedAt),
});
