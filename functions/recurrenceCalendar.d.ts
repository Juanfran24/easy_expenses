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

interface CivilComponents {
  year: number; month: number; day: number; hour: number; minute: number; second: number; ms: number;
}

export declare function civilComponentsInTimeZone(date: Date, timezone: string): CivilComponents;
export declare function zonedComponentsToUtc(components: CivilComponents, timezone: string): Date;
