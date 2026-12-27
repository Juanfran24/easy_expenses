import { dateKeyInTimeZone } from "../../utils";

export { computeRecurrenceOccurrenceDates, type RecurrenceGenerationParams } from "../../../functions/recurrenceCalendar";

export type RecurrenceEditScope = "onlyFuture" | "alsoNext";

// Id determinista por regla y fecha (plan §8.4) — la clave de calendario se
// calcula en la zona horaria del ESPACIO, no la del dispositivo (mismo
// criterio que deriveBillOccurrenceEffectiveStatus), así que dos
// materializaciones del mismo ciclo, aunque corran en dispositivos con
// husos distintos, producen el mismo id y nunca duplican el documento.
export const buildRecurrenceOccurrenceId = (
  parentId: string,
  date: Date,
  timezone: string
): string => `${parentId}_${dateKeyInTimeZone(date, timezone)}`;
