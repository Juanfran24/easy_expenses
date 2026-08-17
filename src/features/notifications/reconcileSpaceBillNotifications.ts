import { Bill } from "../../models/Bill";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "../../data/firebase/repositories/billOccurrencesRepository";
import { reconcileBillOccurrenceNotifications } from "./billOccurrenceNotifications";

// Plan §8.4/S-07.4: "reconciliar al abrir la app (cancelar huérfanas,
// reprogramar faltantes)". Un solo pase por TODAS las ocurrencias del
// espacio (no solo las de un bill): cada una se reconcilia de forma
// independiente y `Promise.allSettled` (mismo criterio que
// materializeSpaceRecurrences, S-07.1) hace que un fallo puntual no bloquee
// al resto ni haga lanzar la función completa.
export const reconcileSpaceBillNotifications = async (spaceId: string): Promise<void> => {
  const [bills, occurrences] = await Promise.all([
    listBills(spaceId),
    listBillOccurrences(spaceId),
  ]);
  const billsById = new Map<string, Bill>(bills.map((bill) => [bill.id, bill]));

  await Promise.allSettled(
    occurrences
      .map((occurrence) => {
        const bill = billsById.get(occurrence.billId);
        if (!bill) return null;
        return reconcileBillOccurrenceNotifications(spaceId, bill, occurrence);
      })
      .filter((task): task is Promise<void> => task !== null)
  );
};
