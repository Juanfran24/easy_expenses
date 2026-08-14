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
