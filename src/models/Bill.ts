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
