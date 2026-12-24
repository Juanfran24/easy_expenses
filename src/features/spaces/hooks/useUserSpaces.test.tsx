import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import renderer, { act } from "react-test-renderer";
import { getSpace, listUserSpaceRefs } from "../../../data/firebase/repositories/spacesRepository";
import { useUserSpaces } from "./useUserSpaces";

let mockAuth: { user: { uid: string }; workspaceStatus: string };
jest.mock("../../../context/AuthContext/useAuth", () => ({ useAuth: () => mockAuth }));
jest.mock("../../../data/firebase/repositories/spacesRepository", () => ({
  getSpace: jest.fn(), getSpaceRefFromServer: jest.fn(), listUserSpaceRefs: jest.fn(),
}));
jest.mock("../../notifications/householdBillReminders", () => ({ clearHouseholdBillReminders: jest.fn() }));

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } } });
const onRender = jest.fn();
const shown = () => onRender.mock.lastCall?.[0];
// Los avisos de alertas y recordatorios usan la lista fuera de la app abierta, antes de que exista el espacio.
const Host = () => {
  onRender(useUserSpaces().data?.map(({ space }) => space.id));
  return null;
};

it.each(["loading", "error"])("una cuenta nueva no guarda una lista vacía mientras su espacio está en %s", async (status) => {
  client.clear();
  jest.mocked(listUserSpaceRefs).mockResolvedValue([]);
  mockAuth = { user: { uid: "u1" }, workspaceStatus: status };
  const ui = () => <QueryClientProvider client={client}><Host /></QueryClientProvider>;
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(ui()); });
  expect(shown()).toBeUndefined();

  jest.mocked(listUserSpaceRefs).mockResolvedValue([{ spaceId: "personal_u1", role: "owner" }]);
  jest.mocked(getSpace).mockResolvedValue({ id: "personal_u1" } as Awaited<ReturnType<typeof getSpace>>);
  mockAuth = { ...mockAuth, workspaceStatus: "ready" };
  await act(async () => { tree.update(ui()); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  expect(shown()).toEqual(["personal_u1"]);
  act(() => tree.unmount());
});
