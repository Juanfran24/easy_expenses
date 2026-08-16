import { RecurrenceRule } from "../../models/Bill";
import { dateKeyInTimeZone } from "../../utils";
import { computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

export const resolveRecurrenceStart = (
  draft: Pick<RecurrenceRule, "frequency" | "interval" | "weekday" | "dayOfMonth">,
  occurredAt: Date,
  timezone: string
): Date => {
  const searchRule: RecurrenceRule = {
    ...draft,
    startsAt: occurredAt,
    endsAt: null,
    count: null,
  };
  const daysPerCycle =
    draft.frequency === "weekly" ? 7 : draft.frequency === "monthly" ? 31 : 366;
  const horizonEnd = new Date(
    occurredAt.getTime() + daysPerCycle * draft.interval * 3 * 24 * 60 * 60 * 1000
  );
  const occurredAtKey = dateKeyInTimeZone(occurredAt, timezone);
  const dates = computeRecurrenceOccurrenceDates(searchRule, { timezone, horizonEnd });

  return dates.find((date) => dateKeyInTimeZone(date, timezone) !== occurredAtKey) ?? occurredAt;
};
