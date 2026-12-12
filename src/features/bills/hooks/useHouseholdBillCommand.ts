import { useRef } from "react";
import { manageHouseholdBill, type HouseholdBillCommand } from "../../../data/firebase/repositories/householdBillsRepository";
import { newHouseholdRequestId } from "../../../data/firebase/householdFunctions";
import { useAuth } from "../../../context/AuthContext/useAuth";
import { finishPendingHouseholdBillCreation, getPendingHouseholdBillCreation } from "../pendingHouseholdBillCreation";

export function useHouseholdBillCommand() {
  const pending = useRef(new Map<string, string>());
  const { user } = useAuth();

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
    const key = JSON.stringify([expectedActor, spaceId, command]);
    const requestId = pending.current.get(key) ?? newHouseholdRequestId();
    pending.current.set(key, requestId);
    const result = await manageHouseholdBill({ ...command, spaceId, requestId, expectedActor });
    pending.current.delete(key);
    return result;
  };
}
