import { periodKeyInTimeZone } from "../../utils";

export { buildPeriodOptions } from "./periodOptions";
export type { PeriodOption } from "./periodOptions";

export const resolveActivePeriodKey = (
  storedPeriodKey: string | null,
  timezone: string,
  now: Date = new Date()
): string => storedPeriodKey ?? periodKeyInTimeZone(now, timezone);
