// Plan §8.3: solo tres estados se persisten. "due"/"overdue" son estados
// EFECTIVOS derivados de `dueAt`, la zona horaria del espacio y el reloj —
// nunca se escriben, se calculan (ver features/bills/billInvariants.ts
// #deriveBillOccurrenceEffectiveStatus).
export type BillOccurrenceStatus = "scheduled" | "paid" | "skipped";

export type BillOccurrenceEffectiveStatus =
  | "scheduled"
  | "due"
  | "overdue"
  | "paid"
  | "skipped";

// Plan §9/§8.3. Sin `createdBy`: a diferencia de `Bill`, una ocurrencia no
// se atribuye a un usuario concreto (la materializa la regla de repetición
// de la obligación, PR-07, o el formulario al crear un `Bill` sin
// recurrencia).
export interface BillOccurrence {
  id: string;
  billId: string;
  dueAt: Date;
  // Fecha que la serie le dio, si la cuota se movió de día: sin ella, la
  // materialización volvería a crear esa fecha.
  cycleDueAt?: Date;
  amountMinor: number;
  status: BillOccurrenceStatus;
  paidAt?: Date | null;
  paidFromAccountId?: string | null;
  linkedTransactionId?: string | null;
  notificationIds?: string[];
  // S-06.2, mismo criterio y mismo motivo que Bill.legacyId/migratedAt (ver
  // models/Bill.ts): auditabilidad de la migración de Payments (plan §12.1).
  legacyId?: string;
  migratedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

// Versión de BillOccurrence con fechas como string ISO, para pasar una
// ocurrencia por parámetros de navegación al editarla — mismo patrón que
// models/FinanceTransaction.ts#SerializedFinanceTransaction (S-05.7).
export type SerializedBillOccurrence = Omit<
  BillOccurrence,
  "dueAt" | "cycleDueAt" | "paidAt" | "migratedAt" | "createdAt" | "updatedAt"
> & {
  dueAt: string;
  cycleDueAt?: string;
  paidAt?: string | null;
  migratedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const serializeBillOccurrence = (
  occurrence: BillOccurrence
): SerializedBillOccurrence => ({
  ...occurrence,
  dueAt: occurrence.dueAt.toISOString(),
  cycleDueAt: occurrence.cycleDueAt?.toISOString(),
  paidAt: occurrence.paidAt == null ? occurrence.paidAt : occurrence.paidAt.toISOString(),
  migratedAt: occurrence.migratedAt?.toISOString(),
  createdAt: occurrence.createdAt.toISOString(),
  updatedAt: occurrence.updatedAt.toISOString(),
});

export const deserializeBillOccurrence = (
  occurrence: SerializedBillOccurrence
): BillOccurrence => ({
  ...occurrence,
  dueAt: new Date(occurrence.dueAt),
  cycleDueAt: occurrence.cycleDueAt ? new Date(occurrence.cycleDueAt) : undefined,
  paidAt: occurrence.paidAt == null ? occurrence.paidAt : new Date(occurrence.paidAt),
  migratedAt: occurrence.migratedAt ? new Date(occurrence.migratedAt) : undefined,
  createdAt: new Date(occurrence.createdAt),
  updatedAt: new Date(occurrence.updatedAt),
});
