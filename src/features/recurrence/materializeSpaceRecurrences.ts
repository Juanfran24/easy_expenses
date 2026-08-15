import { Bill } from "../../models/Bill";
import { RecurringRule } from "../../models/RecurringRule";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { listRecurringRules } from "../../data/firebase/repositories/recurringRulesRepository";
import { materializeBillOccurrences } from "./materializeBillOccurrences";
import { materializeRecurringOccurrences } from "./materializeRecurringOccurrences";

// Plan §8.4: "materialización de un horizonte de 90 días... al abrir la
// app." Recorre TODAS las obligaciones con recurrencia y reglas recurrentes
// ACTIVAS del espacio y las materializa. Se llama desde AuthProvider.tsx,
// encadenado tras `ensureUnassignedAccount` (mismo punto de "arranque de
// espacio" que ya usa `ensurePersonalSpace`). Nunca lanza: un fallo (de
// lectura o de una regla puntual) se reporta a consola y no bloquea el
// resto — mismo criterio de resiliencia que el resto de AuthProvider ("un
// fallo aquí no bloquea transacciones ni pagos").
export const materializeSpaceRecurrences = async (spaceId: string): Promise<void> => {
  let bills: Bill[];
  let rules: RecurringRule[];
  try {
    [bills, rules] = await Promise.all([listBills(spaceId), listRecurringRules(spaceId)]);
  } catch (error) {
    console.error("No se pudieron leer las reglas de recurrencia del espacio:", error);
    return;
  }

  const tasks = [
    ...bills
      .filter((bill) => bill.active && bill.recurrence)
      .map((bill) => materializeBillOccurrences(spaceId, bill)),
    ...rules.filter((rule) => rule.active).map((rule) => materializeRecurringOccurrences(spaceId, rule)),
  ];

  const results = await Promise.allSettled(tasks);
  results.forEach((result) => {
    if (result.status === "rejected") {
      console.error("No se pudo materializar una recurrencia:", result.reason);
    }
  });
};
