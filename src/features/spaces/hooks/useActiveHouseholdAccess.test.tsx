import React, { useEffect } from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import type { User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import * as repository from "@/src/data/firebase/repositories/spacesRepository";
import type { Space, SpaceRole } from "@/src/models/Space";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { useStore } from "@/src/store";
import RootLayout from "@/src/layout";
import { useActiveHouseholdAccess } from "./useActiveHouseholdAccess";
import { useActiveSpace } from "./useActiveSpace";

let mockUser: User;
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: mockUser, workspaceStatus: "ready", handleLogout: jest.fn() }),
}));
jest.mock("@/src/database", () => ({ auth: { get currentUser() { return mockUser; } } }));
jest.mock("@/src/services/transactions", () => ({}));
jest.mock("@/src/services/payments", () => ({}));
jest.mock("@/src/features/notifications/BillReminderNotificationHost", () => ({ BillReminderNotificationHost: () => null }));
jest.mock("@/src/navigation/auth", () => () => null);
jest.mock("@/src/layout/WorkspaceHalo", () => ({ WorkspaceHalo: () => null }));
jest.mock("@/src/navigation", () => {
  const { useState } = jest.requireActual<typeof React>("react");
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  const { useStore } = jest.requireActual<typeof import("@/src/store")>("@/src/store");
  return function MockRootStack() {
    const [route] = useState(() => useStore.getState().activeSpaceId === "home" ? "Detalle privado" : "Inicio Personal");
    return <Text>{route}</Text>;
  };
});
jest.mock("@/src/components/ScreenScaffold", () => ({
  __esModule: true,
  default: ({ children }: React.PropsWithChildren) => children,
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  getSpace: jest.fn(), listUserSpaceRefs: jest.fn(), getSpaceRefFromServer: jest.fn(),
  observeSpaceMembership: jest.fn(), readSpaceMembershipFromServer: jest.fn(),
}));

const repo = jest.mocked(repository);
const personalId = "personal";
const homeId = "home";
const denial = new FirebaseError("permission-denied", "denied");
const space = (id: string): Space => ({
  id, name: id, type: id === personalId ? "personal" : "household",
  baseCurrency: "COP", timezone: "America/Bogota", ownerId: "owner",
  createdAt: new Date(0), updatedAt: new Date(0), schemaVersion: 2,
});
let reportRole: (role: SpaceRole | null) => void;
let reportError: (error: FirebaseError) => void;
let latest: ReturnType<typeof useActiveHouseholdAccess>;
let role: SpaceRole | undefined;
let tree: ReturnType<typeof renderer.create>;
let client: ReturnType<typeof createTestQueryClient>;

function Harness() {
  const access = useActiveHouseholdAccess(mockUser);
  const { activeSpace } = useActiveSpace();
  useEffect(() => {
    latest = access;
    role = activeSpace?.role;
  });
  return null;
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockUser = { uid: "member" } as User;
  resetStore();
  seedStore({ activeSpaceId: homeId });
  repo.listUserSpaceRefs.mockResolvedValue([{ spaceId: personalId, role: "owner" }, { spaceId: homeId, role: "editor" }]);
  repo.getSpace.mockImplementation(async (id) => space(id));
  repo.getSpaceRefFromServer.mockResolvedValue(null);
  repo.readSpaceMembershipFromServer.mockResolvedValue("viewer");
  repo.observeSpaceMembership.mockImplementation((_uid, _id, onRole, onError) => {
    reportRole = onRole;
    reportError = onError;
    return jest.fn();
  });
  client = createTestQueryClient();
  await act(async () => { tree = renderer.create(withQueryClient(<Harness />, client)); });
});

afterEach(() => {
  act(() => tree?.unmount());
  client?.clear();
});

it("aplica el rol confirmado al Hogar activo aunque un refetch traiga el índice anterior", async () => {
  expect(role).toBe("editor");
  act(() => reportRole("viewer"));
  expect(role).toBe("viewer");
  await act(async () => { await client.invalidateQueries({ queryKey: queryKeys.spaces("member") }); });
  expect(role).toBe("viewer");
});

it("bloquea al recibir denegación y solo vuelve a Personal tras confirmar la baja", async () => {
  client.setQueryData(["space", homeId, "detail"], { amount: 10 });
  client.setQueryData(["space", personalId, "detail"], { amount: 20 });
  repo.getSpaceRefFromServer.mockRejectedValueOnce(new FirebaseError("unavailable", "offline"));
  await act(async () => reportError(denial));
  expect(latest.blocked).toBe(true);
  expect(useStore.getState().activeSpaceId).toBe(homeId);
  await act(async () => { await latest.retry(); });
  expect(latest.blocked).toBe(false);
  expect(useStore.getState().activeSpaceId).toBe(personalId);
  expect(client.getQueryData(["space", homeId, "detail"])).toBeUndefined();
  expect(client.getQueryData(["space", personalId, "detail"])).toEqual({ amount: 20 });
  expect(client.getQueryData(queryKeys.spaces("member"))).toEqual([{ space: space(personalId), role: "owner" }]);
});

it("una referencia vigente no basta para reabrir sin confirmar la membresía en servidor", async () => {
  repo.getSpaceRefFromServer.mockResolvedValue({ spaceId: homeId, role: "viewer" });
  repo.readSpaceMembershipFromServer.mockRejectedValueOnce(denial);
  await act(async () => reportError(denial));
  expect(latest.blocked).toBe(true);
  await act(async () => { await latest.retry(); });
  expect(latest.blocked).toBe(false);
  expect(role).toBe("viewer");
});

it("ignora una denegación tardía del Hogar que ya no está seleccionado", async () => {
  act(() => useStore.getState().setActiveSpaceId(personalId));
  await act(async () => reportError(denial));
  expect(latest.blocked).toBe(false);
  expect(useStore.getState().activeSpaceId).toBe(personalId);
  expect(repo.getSpaceRefFromServer).not.toHaveBeenCalled();
});

it("sigue observando y bloquea el detalle si el selector pierde antes la referencia al Hogar", async () => {
  await act(async () => {
    tree.unmount();
    tree = renderer.create(withQueryClient(
      <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom: 0 }}>
        <RootLayout />
      </SafeAreaInsetsContext.Provider>, client));
  });
  const hasText = (value: string) => tree.root.findAllByType(Text).some((node) => node.props.children === value);
  expect(hasText("Detalle privado")).toBe(true);
  client.setQueryData(["space", homeId, "detail"], { amount: 10 });
  client.setQueryData(["space", personalId, "detail"], { amount: 20 });
  repo.listUserSpaceRefs.mockResolvedValue([{ spaceId: personalId, role: "owner" }]);
  let confirm!: (value: null) => void;
  repo.getSpaceRefFromServer.mockReturnValueOnce(new Promise((resolve) => { confirm = resolve; }));
  await act(async () => { await client.invalidateQueries({ queryKey: queryKeys.spaces("member") }); });
  await act(async () => reportError(denial));
  expect(hasText("Detalle privado")).toBe(false);
  expect(hasText("No pudimos abrir este espacio. Revisa tu conexión e inténtalo de nuevo.")).toBe(true);
  await act(async () => confirm(null));
  expect(hasText("Detalle privado")).toBe(false);
  expect(hasText("Inicio Personal")).toBe(true);
  expect(useStore.getState().activeSpaceId).toBe(personalId);
  expect(client.getQueryData(["space", homeId, "detail"])).toBeUndefined();
  expect(client.getQueryData(["space", personalId, "detail"])).toEqual({ amount: 20 });
});
