import type { RecurrenceRule } from "../../models/Bill";
import { dateKeyInTimeZone } from "../../utils";
import { resolveRecurrenceStart } from "./resolveRecurrenceStart";

export type RepeatFrequency = RecurrenceRule["frequency"];

/** Rule for an expense that repeats, starting at its next date: never before today. */
export const nextRepeat = (frequency: RepeatFrequency, occurredAt: Date, timezone: string, now = new Date()): RecurrenceRule => {
  const key = dateKeyInTimeZone(occurredAt, timezone);
  const draft = {
    frequency,
    interval: 1,
    weekday: frequency === "weekly" ? new Date(`${key}T12:00:00Z`).getUTCDay() : undefined,
    dayOfMonth: frequency === "monthly" ? Number(key.slice(8)) : undefined,
  };
  const today = dateKeyInTimeZone(now, timezone);
  let startsAt = resolveRecurrenceStart(draft, occurredAt, timezone);
  while (dateKeyInTimeZone(startsAt, timezone) < today) {
    const next = resolveRecurrenceStart(draft, startsAt, timezone);
    if (next <= startsAt) break;
    startsAt = next;
  }
  return { ...draft, startsAt, endsAt: null, count: null };
};
