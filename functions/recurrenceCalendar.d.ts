import type { RecurrenceRule } from "../src/models/Bill";

export interface RecurrenceGenerationParams {
  /** Zona horaria del espacio (plan §9.1) — nunca la del dispositivo. */
  timezone: string;
  /** Ninguna ocurrencia se genera después de este instante. */
  horizonEnd: Date;
}

export declare const computeRecurrenceOccurrenceDates: (
  rule: RecurrenceRule, params: RecurrenceGenerationParams
) => Date[];

export declare function combineDateAndTimeInZone(date: Date, time: Date, timezone: string): Date;
