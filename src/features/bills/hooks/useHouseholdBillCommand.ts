import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../../data/firebase/queries/queryKeys";
import { manageHouseholdBill, type HouseholdBillCommand } from "../../../data/firebase/repositories/householdBillsRepository";
import { newHouseholdRequestId } from "../../../data/firebase/householdFunctions";
import type { BillOccurrence } from "../../../models/BillOccurrence";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { finishPendingHouseholdBillCreation, getPendingHouseholdBillCreation } from "../pendingHouseholdBillCreation";

export function useHouseholdBillCommand() {
  const pending = useRef(new Map<string, string>());
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return async (spaceId: string, command: HouseholdBillCommand) => {
    if (!user?.uid) throw new Error("Inicia sesión para gestionar pagos.");
    const expectedActor = user.uid;
    if (command.action === "create") {
      const requestId = await getPendingHouseholdBillCreation(expectedActor, spaceId);
      try {
        const result = await manageHouseholdBill({ ...command, spaceId, requestId, expectedActor });
        // A successful receipt is authoritative even if local cleanup fails.
        await finishPendingHouseholdBillCreation(expectedActor, spaceId, requestId).catch(() => undefined);
        return result;
      } catch (error) {
        if (typeof error === "object" && error !== null && "code" in error && error.code === "functions/invalid-argument") {
          await finishPendingHouseholdBillCreation(expectedActor, spaceId, requestId).catch(() => undefined);
        }
        throw error;
      }
    }
    // Paying is the only command that can be sent again unchanged after being undone. If the payment
    // changed on screen since the last attempt, the old receipt would report a payment that is not there.
    const shownVersion = command.action === "pay"
      ? queryClient.getQueryData<BillOccurrence[]>(queryKeys.billOccurrences(spaceId))
        ?.find(({ id }) => id === command.occurrenceId)?.updatedAt
      : undefined;
    const key = JSON.stringify([expectedActor, spaceId, command, shownVersion]);
    const requestId = pending.current.get(key) ?? newHouseholdRequestId();
    pending.current.set(key, requestId);
    const result = await manageHouseholdBill({ ...command, spaceId, requestId, expectedActor });
    pending.current.delete(key);
    return result;
  };
}
