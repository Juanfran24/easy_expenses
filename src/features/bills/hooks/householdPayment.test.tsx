// En un espacio compartido escribe el servidor: una respuesta perdida no dice si el pago se guardó.
import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { usePayBillOccurrence } from "./usePayBillOccurrence";
import { useUndoBillOccurrencePayment } from "./useUndoBillOccurrencePayment";

jest.mock("@/src/database", () => ({ database: {}, auth: { currentUser: null } }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({}));
jest.mock("@/src/data/firebase/repositories/householdBillsRepository", () => ({ manageHouseholdBill: jest.fn() }));
jest.mock("@/src/data/firebase/householdFunctions", () => {
  let created = 0;
  return { newHouseholdRequestId: () => `request-${(created += 1)}` };
});

const command = jest.mocked(manageHouseholdBill);
type Mutation = { mutateAsync: (input: { occurrenceId: string; transactionId: string }) => Promise<unknown> };

it.each<[string, () => Mutation]>([
  ["pagar", () => usePayBillOccurrence(true)],
  ["deshacer", () => useUndoBillOccurrencePayment(true)],
])("%s: si se guardó pero la respuesta se perdió, avisa y el reintento repite la misma solicitud", async (_name, useHook) => {
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  const saved = { occurrenceId: "o1", transactionId: "t1" };
  command.mockReset()
    .mockRejectedValueOnce(Object.assign(new Error("deadline-exceeded"), { code: "functions/deadline-exceeded" }))
    .mockResolvedValueOnce(saved);
  let mutation!: Mutation;
  const Harness = () => {
    const value = useHook();
    useEffect(() => { mutation = value; });
    return null;
  };
  const client = createTestQueryClient();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(withQueryClient(<Harness />, client)); });

  await act(async () => { await expect(mutation.mutateAsync(saved)).rejects.toBeInstanceOf(UnconfirmedWriteError); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["space", "space-1", "billOccurrences"] });
  await act(async () => { await expect(mutation.mutateAsync(saved)).resolves.toEqual(saved); });
  const [first, second] = command.mock.calls.map(([input]) => input);
  expect(second).toEqual(first);
  act(() => tree.unmount());
  client.clear();
});
