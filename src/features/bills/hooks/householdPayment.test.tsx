// En un espacio compartido escribe el servidor: una respuesta perdida no dice si el pago se guardó.
import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import type { BillOccurrence } from "@/src/models/BillOccurrence";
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
type Mutation = { mutateAsync: (input: { occurrenceId: string; transactionId?: string }) => Promise<unknown> };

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
  const { client, invalidate, mutation, unmount } = mount(useHook);

  await act(async () => { await expect(mutation().mutateAsync(saved)).rejects.toBeInstanceOf(UnconfirmedWriteError); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.billOccurrences("space-1") });
  await act(async () => { await expect(mutation().mutateAsync(saved)).resolves.toEqual(saved); });
  const [first, second] = command.mock.calls.map(([input]) => input);
  expect(second).toEqual(first);
  unmount();
  client.clear();
});

it("pagar otra vez tras deshacer es una solicitud nueva: con la anterior, el servidor devolvería su recibo sin pagar", async () => {
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  const lost = () => Object.assign(new Error("internal"), { code: "functions/internal" });
  command.mockReset().mockRejectedValueOnce(lost()).mockRejectedValueOnce(lost()).mockResolvedValue({ occurrenceId: "o1", transactionId: "t2" });
  const { client, mutation, unmount } = mount(() => usePayBillOccurrence(true));
  const show = (status: BillOccurrence["status"], updatedAt: string) =>
    client.setQueryData(queryKeys.billOccurrences("space-1"), [{ id: "o1", status, updatedAt: new Date(updatedAt) }]);
  const pay = () => act(async () => { await mutation().mutateAsync({ occurrenceId: "o1" }).catch(() => {}); });

  show("scheduled", "2026-12-24T10:00:00Z");
  await pay();
  // La lista aún no se releyó, o volvió igual porque no se guardó: es el mismo intento.
  show("scheduled", "2026-12-24T10:00:00Z");
  await pay();
  // Sí se guardó; esta persona u otra lo deshizo y vuelve a verse pendiente.
  show("paid", "2026-12-24T10:01:00Z");
  show("scheduled", "2026-12-24T10:02:00Z");
  await pay();

  const [first, retry, again] = command.mock.calls.map(([input]) => "requestId" in input && input.requestId);
  expect(retry).toBe(first);
  expect(again).not.toBe(first);
  unmount();
  client.clear();
});

function mount(useHook: () => Mutation) {
  let current!: Mutation;
  const Harness = () => {
    const value = useHook();
    useEffect(() => { current = value; });
    return null;
  };
  const client = createTestQueryClient();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(withQueryClient(<Harness />, client)); });
  return { client, invalidate, mutation: () => current, unmount: () => act(() => tree.unmount()) };
}
