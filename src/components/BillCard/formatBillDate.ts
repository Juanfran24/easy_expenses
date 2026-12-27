import { formatDay } from "@/src/utils/dateFormat";

export const formatBillOriginalDue = (dueAt: Date, timezone: string): string =>
  `Vencía el ${formatDay(dueAt, timezone)}`;
