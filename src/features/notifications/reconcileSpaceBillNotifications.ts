import { listBills } from "../../data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "../../data/firebase/repositories/billOccurrencesRepository";
import { reconcileAllBillNotifications } from "./billOccurrenceNotifications";

// Plan §8.4/S-07.4: "reconciliar al abrir la app (cancelar huérfanas, reprogramar faltantes)".
// Lee las dos listas y nada más: qué hay programado lo dice el teléfono.
export const reconcileSpaceBillNotifications = (spaceId: string): Promise<void> =>
  reconcileAllBillNotifications(spaceId, () => Promise.all([listBills(spaceId), listBillOccurrences(spaceId)]));
