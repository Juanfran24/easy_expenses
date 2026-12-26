import { ArchivedBillReferenceError } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";

const serverFailures: Record<string, string> = {
  "functions/failed-precondition": "Algo cambió mientras tanto. Actualiza la lista e inténtalo de nuevo.",
  "functions/permission-denied": "Ya no puedes cambiar los pagos de este espacio.",
};

/** What to do when a change to a payment was not saved. The original message can be in English. */
export const billFailureMessage = (error: unknown): string => {
  const code = error instanceof Error && "code" in error ? String(error.code) : "";
  // These say what to change, for example an archived account.
  if (error instanceof ArchivedBillReferenceError || error instanceof UnconfirmedWriteError
    || (error instanceof Error && code === "functions/invalid-argument")) return error.message;
  return serverFailures[code] ?? "Revisa tu conexión e inténtalo de nuevo.";
};
