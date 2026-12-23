import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const SRC = path.join(__dirname, "../..");
// Where the real amount is on purpose, or no screen shows it.
const ALLOWED = [
  "components/AmountField/index.tsx", // field being typed
  "domain/money/format.ts",
  "domain/money/index.ts",
  "domain/money/mask.ts",
  "features/bank-alerts/PendingAlertsSheet.tsx", // Por revisar: needed to recognise it
  "features/hidden-amounts/store.ts",
  "features/home/buildInsights.ts", // default; Home passes its own
  "features/notifications/billReminderContent.ts", // notification, out of scope
  "screens/Payments/BillsListV2/index.tsx", // undo confirmation
  "screens/Transactions/TransactionDetailV2/index.tsx", // void confirmation
];

it("ninguna otra pantalla escribe un monto sin poder ocultarlo", () => {
  const direct = readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => /\bformatMoney\b/.test(readFileSync(path.join(SRC, file), "utf8")));
  expect(direct.sort()).toEqual([...ALLOWED].sort());
});
