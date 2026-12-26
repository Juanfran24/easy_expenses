import type { RecurrenceRule } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { dateKeyInTimeZone } from "../../utils";
import { computeRecurrenceOccurrenceDates } from "./recurrenceEngine";

const DAY_MS = 24 * 60 * 60 * 1000;

// Con otra frecuencia u otro día, las fechas anteriores no son de la serie nueva; y un total que
// antes no existía se cuenta desde este pago. Debe reflejar `startsNewSeries` de functions/householdBills.js.
export const startsNewSeries = (previous: RecurrenceRule, next: RecurrenceRule): boolean =>
  previous.frequency !== next.frequency
  || previous.interval !== next.interval
  || previous.weekday !== next.weekday
  || previous.dayOfMonth !== next.dayOfMonth
  || (previous.count == null && next.count != null);

const countDatesUntil = (rule: RecurrenceRule, until: Date, timezone: string, inclusive: boolean) => {
  const limit = dateKeyInTimeZone(until, timezone);
  return computeRecurrenceOccurrenceDates(rule, { timezone, horizonEnd: new Date(until.getTime() + DAY_MS) })
    .map((date) => dateKeyInTimeZone(date, timezone))
    .filter((day) => day < limit || (inclusive && day === limit)).length;
};

/** The series starts again at `next.startsAt`, but the total still counts the payments before the edited one. */
export const restartRecurrence = (
  previous: RecurrenceRule | null | undefined, next: RecurrenceRule, editedDueAt: Date, timezone: string,
): RecurrenceRule =>
  next.count == null || previous?.count == null
    ? next
    : { ...next, count: Math.max(1, next.count - countDatesUntil(previous, editedDueAt, timezone, false)) };

/** The rule to store after editing a payment. `next.startsAt` is the date chosen for that payment. */
export const continueRecurrence = ({ previous, next, occurrence, timezone, now = new Date() }: {
  previous: RecurrenceRule | null | undefined;
  next: RecurrenceRule;
  /** The edited payment, as it was before the edit. */
  occurrence: Pick<BillOccurrence, "dueAt" | "status">;
  timezone: string;
  now?: Date;
}): RecurrenceRule => {
  if (previous && !startsNewSeries(previous, next)) return { ...next, startsAt: previous.startsAt };

  const today = dateKeyInTimeZone(now, timezone);
  if (dateKeyInTimeZone(next.startsAt, timezone) > today) {
    return restartRecurrence(previous, next, occurrence.dueAt, timezone);
  }

  // Desde un pago de hoy o antes, la serie nueva sigue después de hoy: si no, inventaría pagos vencidos.
  const following = computeRecurrenceOccurrenceDates({ ...next, endsAt: null, count: null }, {
    timezone, horizonEnd: new Date(now.getTime() + (366 * next.interval + 1) * DAY_MS),
  }).find((date) => dateKeyInTimeZone(date, timezone) > today);
  const elapsed = previous?.count != null
    ? countDatesUntil(previous, now, timezone, true)
    : occurrence.status === "scheduled" ? 1 : 0;
  const finished = !following
    || (next.count != null && next.count <= elapsed)
    || (!!next.endsAt && following > next.endsAt);
  if (finished) return { ...next, endsAt: next.startsAt };
  return { ...next, startsAt: following, count: next.count == null ? next.count : next.count - elapsed };
};

/** Which date of the series an edited payment stands for, so that moving it does not create that date again. */
export const cycleAfterEdit = (cycle: Date, dueAt: Date, rule: RecurrenceRule, timezone: string): Date => {
  const day = dateKeyInTimeZone(cycle, timezone);
  return computeRecurrenceOccurrenceDates(rule, { timezone, horizonEnd: new Date(cycle.getTime() + DAY_MS) })
    .some((date) => dateKeyInTimeZone(date, timezone) === day) ? cycle : dueAt;
};
