import { CurrencyCode } from "../domain/money";
import { RecurrenceRule } from "./Bill";

// Plan §8.4/§10: `spaces/{spaceId}/recurringRules/{ruleId}` — la plantilla de
// un ingreso o gasto que se repite y NO es una obligación (Bill.recurrence
// cubre esa mitad, embebida, ver models/Bill.ts). "no acepta transferencia
// en v1" (plan §8.4): solo income/expense, mismo recorte que TransactionType
// para el caso recurrente.
export type RecurringRuleType = "income" | "expense";

// Reutiliza `RecurrenceRule` (models/Bill.ts) tal cual — misma forma exacta
// del plan §9, sin redefinirla: la única diferencia entre "una obligación
// que se repite" y "un ingreso/gasto que se repite" es dónde vive la regla
// (embebida en Bill vs. documento propio), nunca la forma de la regla en sí
// (ver comentario en Bill.ts).
export interface RecurringRule {
  id: string;
  type: RecurringRuleType;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  // A diferencia de `Bill.defaultAccountId` (opcional: una obligación puede
  // no tener cuenta predeterminada hasta que se paga), un ingreso/gasto
  // recurrente SÍ requiere cuenta desde ya — plan §9.1: "income y expense
  // requieren accountId y categoryId", y `RecurringOccurrence` materializa
  // directamente ese mismo requisito (a diferencia de BillOccurrence, que
  // resuelve la cuenta solo al pagar).
  accountId: string;
  payee?: string;
  note?: string;
  // A diferencia de `Bill.recurrence` (nullable: una obligación puede no
  // repetirse), aquí es obligatoria — sin ella, un `RecurringRule` no tiene
  // razón de existir frente a registrar una `FinanceTransaction` suelta.
  recurrence: RecurrenceRule;
  timezone: string;
  active: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

// Mismo patrón que SerializedRecurrenceRule/SerializedBill (models/Bill.ts,
// S-06.4): fechas como string ISO para pasar por parámetros de navegación
// serializables de React Navigation. Sin consumidor de UI todavía en
// S-07.1 (no hay pantalla que cree/edite RecurringRule), pero se deja listo
// mismo criterio que el resto del modelo v2.
export type SerializedRecurrenceRule = Omit<RecurrenceRule, "startsAt" | "endsAt"> & {
  startsAt: string;
  endsAt?: string | null;
};

export type SerializedRecurringRule = Omit<
  RecurringRule,
  "recurrence" | "createdAt" | "updatedAt"
> & {
  recurrence: SerializedRecurrenceRule;
  createdAt: string;
  updatedAt: string;
};

export const serializeRecurringRule = (rule: RecurringRule): SerializedRecurringRule => ({
  ...rule,
  recurrence: {
    ...rule.recurrence,
    startsAt: rule.recurrence.startsAt.toISOString(),
    endsAt: rule.recurrence.endsAt == null ? rule.recurrence.endsAt : rule.recurrence.endsAt.toISOString(),
  },
  createdAt: rule.createdAt.toISOString(),
  updatedAt: rule.updatedAt.toISOString(),
});

export const deserializeRecurringRule = (rule: SerializedRecurringRule): RecurringRule => ({
  ...rule,
  recurrence: {
    ...rule.recurrence,
    startsAt: new Date(rule.recurrence.startsAt),
    endsAt: rule.recurrence.endsAt == null ? rule.recurrence.endsAt : new Date(rule.recurrence.endsAt),
  },
  createdAt: new Date(rule.createdAt),
  updatedAt: new Date(rule.updatedAt),
});
