import { formatDay } from "@/src/utils/dateFormat";

export const formatBillOriginalDue = (dueAt: Date, timezone: string): string =>
  `Vencimiento original: ${formatDay(dueAt, timezone)}`;
