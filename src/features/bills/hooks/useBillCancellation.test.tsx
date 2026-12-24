import React, { useEffect } from "react";
import renderer, { act } from "react-test-renderer";
import type { QueryClient } from "@tanstack/react-query";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { skipBillOccurrence, stopRepeatingBill } from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { cancelBillOccurrenceNotifications } from "@/src/features/notifications/billOccurrenceNotifications";
import type { Bill } from "@/src/models/Bill";
import type { BillOccurrence } from "@/src/models/BillOccurrence";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useSkipBillOccurrence, useStopRepeatingBill } from "./useBillCancellation";
import { syncSavedHouseholdBill } from "./useHouseholdBillSync";

jest.mock("@/src/features/notifications/billOccurrenceNotifications", () => ({ cancelBillOccurrenceNotifications: jest.fn() }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  skipBillOccurrence: jest.fn(),
  stopRepeatingBill: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/householdBillsRepository", () => ({ manageHouseholdBill: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  getSpace: jest.fn(),
  listUserSpaceRefs: jest.fn(),
}));
jest.mock("@/src/data/firebase/householdFunctions", () => {
  let created = 0;
  return { newHouseholdRequestId: () => `request-${(created += 1)}` };
});
jest.mock("./useHouseholdBillSync", () => ({ syncSavedHouseholdBill: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const bill = { id: "bill-1", householdRevision: 3 } as Bill;
const occurrence = { id: "occ-1", billId: "bill-1" } as BillOccurrence;
const skipInput = { bill, occurrence };
const stopInput = { bill, due: "skip" as const };

let latest: { skip: ReturnType<typeof useSkipBillOccurrence>; stop: ReturnType<typeof useStopRepeatingBill> };
const Harness = () => {
  const skip = useSkipBillOccurrence();
  const stop = useStopRepeatingBill();
  useEffect(() => { latest = { skip, stop }; });
  return null;
};

let client: QueryClient;
let invalidate: jest.SpyInstance;
let tree: ReturnType<typeof renderer.create>;
const mount = async (type: "personal" | "household") => {
  (listUserSpaceRefs as jest.Mock).mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  (getSpace as jest.Mock).mockResolvedValue({ id: "space-1", type });
  await act(async () => { tree = renderer.create(withQueryClient(<Harness />, client)); });
};
const expectListsRefreshed = () => {
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.bills("space-1") });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.billOccurrences("space-1") });
};

beforeEach(() => {
  jest.clearAllMocks();
  resetStore();
  seedStore({ activeSpaceId: "space-1" });
  client = createTestQueryClient();
  // El temporizador de limpieza de una mutación (5 min) mantendría vivo el proceso de Jest.
  client.setDefaultOptions({ queries: { retry: false }, mutations: { gcTime: Infinity } });
  invalidate = jest.spyOn(client, "invalidateQueries");
  (cancelBillOccurrenceNotifications as jest.Mock).mockResolvedValue(undefined);
  (syncSavedHouseholdBill as jest.Mock).mockResolvedValue(undefined);
  (manageHouseholdBill as jest.Mock).mockResolvedValue({});
});
afterEach(() => {
  act(() => tree.unmount());
  client.clear();
});

describe("Personal", () => {
  it("omite la cuota y cancela sus avisos después de guardar", async () => {
    (skipBillOccurrence as jest.Mock).mockResolvedValue([occurrence]);
    await mount("personal");

    await act(async () => { await latest.skip.mutateAsync(skipInput); });

    expect(skipBillOccurrence).toHaveBeenCalledWith("space-1", "occ-1");
    expect(cancelBillOccurrenceNotifications).toHaveBeenCalledWith("space-1", [occurrence]);
    expect(manageHouseholdBill).not.toHaveBeenCalled();
    expectListsRefreshed();
  });

  it("deja de repetir con la elección sobre lo que vence hoy o antes", async () => {
    (stopRepeatingBill as jest.Mock).mockResolvedValue([occurrence]);
    await mount("personal");

    await act(async () => { await latest.stop.mutateAsync(stopInput); });

    expect(stopRepeatingBill).toHaveBeenCalledWith("space-1", "bill-1", "skip", undefined);
    expect(cancelBillOccurrenceNotifications).toHaveBeenCalledWith("space-1", [occurrence]);
    expectListsRefreshed();
  });

  it("un aviso que no se puede cancelar no hace fallar lo ya guardado", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    (skipBillOccurrence as jest.Mock).mockResolvedValue([occurrence]);
    (cancelBillOccurrenceNotifications as jest.Mock).mockRejectedValueOnce(new Error("nativo"));
    await mount("personal");

    await act(async () => { await latest.skip.mutateAsync(skipInput); });

    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });

  it("si no se guarda, conserva los avisos, actualiza las listas y lanza el error", async () => {
    (skipBillOccurrence as jest.Mock).mockRejectedValue(new Error("rechazado"));
    await mount("personal");

    await act(async () => { await expect(latest.skip.mutateAsync(skipInput)).rejects.toThrow("rechazado"); });

    expect(cancelBillOccurrenceNotifications).not.toHaveBeenCalled();
    expectListsRefreshed();
  });
});

describe("espacio compartido", () => {
  it("omite por el servidor con la revisión vista y sincroniza los recordatorios", async () => {
    await mount("household");

    await act(async () => { await latest.skip.mutateAsync(skipInput); });

    expect(manageHouseholdBill).toHaveBeenCalledWith({
      action: "skip", occurrenceId: "occ-1", expectedRevision: 3,
      spaceId: "space-1", expectedActor: "u1", requestId: expect.any(String),
    });
    expect(skipBillOccurrence).not.toHaveBeenCalled();
    expect(syncSavedHouseholdBill).toHaveBeenCalledWith("u1", "space-1", "bill-1", false, expect.any(Function));
    expectListsRefreshed();
  });

  it("repetir un envío fallido usa el mismo identificador", async () => {
    (manageHouseholdBill as jest.Mock).mockRejectedValueOnce(new Error("sin respuesta"));
    await mount("household");

    await act(async () => { await expect(latest.stop.mutateAsync(stopInput)).rejects.toThrow("sin respuesta"); });
    expect(syncSavedHouseholdBill).not.toHaveBeenCalled();
    await act(async () => { await latest.stop.mutateAsync(stopInput); });

    const [[first], [second]] = (manageHouseholdBill as jest.Mock).mock.calls;
    expect(second).toEqual(first);
    expect(first).toMatchObject({ action: "stopRepeating", billId: "bill-1", expectedRevision: 3, due: "skip" });
    expect(stopRepeatingBill).not.toHaveBeenCalled();
  });

  it("si el servidor no respondió, dice que falta confirmar y repetirlo no lo aplica dos veces", async () => {
    (manageHouseholdBill as jest.Mock).mockRejectedValueOnce(Object.assign(new Error("internal"), { code: "functions/internal" }));
    await mount("household");

    await act(async () => { await expect(latest.stop.mutateAsync(stopInput)).rejects.toBeInstanceOf(UnconfirmedWriteError); });
    await act(async () => { await latest.stop.mutateAsync(stopInput); });

    const [[first], [second]] = (manageHouseholdBill as jest.Mock).mock.calls;
    expect(second.requestId).toBe(first.requestId);
    expectListsRefreshed();
  });

  it("si fallan los recordatorios, el cambio sigue siendo un éxito", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    (syncSavedHouseholdBill as jest.Mock).mockRejectedValue(new Error("sin red"));
    await mount("household");

    await act(async () => { await latest.skip.mutateAsync(skipInput); });

    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });
});

it("no escribe mientras no se conoce el tipo del espacio activo", async () => {
  await mount("personal");
  act(() => seedStore({ activeSpaceId: "space-2" }));

  await act(async () => { await expect(latest.skip.mutateAsync(skipInput)).rejects.toThrow("No hay un espacio activo"); });

  expect(skipBillOccurrence).not.toHaveBeenCalled();
  expect(manageHouseholdBill).not.toHaveBeenCalled();
});
