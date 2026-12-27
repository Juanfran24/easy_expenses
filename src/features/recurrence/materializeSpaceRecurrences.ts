import { Bill } from "../../models/Bill";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { materializeBillOccurrences } from "./materializeBillOccurrences";

// Plan §8.4: "materialización de un horizonte de 90 días... al abrir la
// app." Recorre TODAS las obligaciones ACTIVAS con recurrencia del espacio y
// las materializa. Las reglas recurrentes no: ninguna pantalla las muestra. Se llama desde AuthProvider.tsx,
// encadenado tras `ensureUnassignedAccount` (mismo punto de "arranque de
// espacio" que ya usa `ensurePersonalSpace`). Nunca lanza: un fallo (de
// lectura o de una regla puntual) se reporta a consola y no bloquea el
// resto — mismo criterio de resiliencia que el resto de AuthProvider ("un
// fallo aquí no bloquea transacciones ni pagos").
export const materializeSpaceRecurrences = async (spaceId: string): Promise<void> => {
  let bills: Bill[];
  try {
    bills = await listBills(spaceId);
  } catch (error) {
    console.error("No se pudieron leer las reglas de recurrencia del espacio:", error);
    return;
  }

  const tasks = [
    ...bills
      .filter((bill) => bill.active && bill.recurrence)
      .map((bill) => materializeBillOccurrences(spaceId, bill)),
  ];

  const results = await Promise.allSettled(tasks);
  results.forEach((result) => {
    if (result.status === "rejected") {
      console.error("No se pudo materializar una recurrencia:", result.reason);
    }
  });
};
