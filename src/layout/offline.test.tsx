// Uses the real spaces query and repository: only Firestore's answers are faked.
import React, { useState } from "react";
import renderer, { act } from "react-test-renderer";
import { TextInput } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { getDoc, getDocs, getDocsFromServer } from "firebase/firestore";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import RootLayout from "./index";

const mockUser = { uid: "u1" };
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: mockUser, workspaceStatus: "ready", handleLogout: jest.fn() }),
}));
jest.mock("@/src/database", () => ({ auth: { currentUser: null }, database: {} }));
jest.mock("@/src/services/transactions", () => ({}));
jest.mock("@/src/services/payments", () => ({}));
jest.mock("@/src/features/account-deletion/device", () => ({ resumeAcceptedDeletions: jest.fn().mockResolvedValue(undefined) }));
jest.mock("@/src/features/bank-alerts/BankAlertNotificationHost", () => ({ BankAlertNotificationHost: () => null }));
jest.mock("@/src/features/notifications/BillReminderNotificationHost", () => ({ BillReminderNotificationHost: () => null }));
jest.mock("@/src/layout/WorkspaceHalo", () => ({ WorkspaceHalo: () => null }));
jest.mock("@/src/navigation/auth", () => () => null);
jest.mock("@/src/navigation", () => function MockForm() {
  const { TextInput: Input } = jest.requireActual<typeof import("react-native")>("react-native");
  const { useState: useDraft } = jest.requireActual<typeof React>("react") as { useState: typeof useState };
  const [draft, setDraft] = useDraft("");
  return <Input value={draft} onChangeText={setDraft} />;
});
jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({})),
  doc: jest.fn(() => ({})),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  getDocsFromServer: jest.fn(),
}));

const offline = new FirebaseError("unavailable", "offline");
const personal = {
  id: "personal",
  exists: () => true,
  data: () => ({
    name: "Personal", type: "personal", ownerId: "u1", baseCurrency: "COP", timezone: "America/Bogota",
    createdAt: new Date(0), updatedAt: new Date(0), schemaVersion: 2,
  }),
};
const refs = { docs: [{ id: "personal", data: () => ({ role: "owner" }) }] };
const connect = () => {
  jest.mocked(getDocs).mockResolvedValue(refs as never);
  jest.mocked(getDocsFromServer).mockResolvedValue(refs as never);
  jest.mocked(getDoc).mockResolvedValue(personal as never);
};
// What the SDK does with no network and no disk cache (measured with offline.cjs).
const disconnect = () => {
  jest.mocked(getDocs).mockResolvedValue({ docs: [] } as never);
  jest.mocked(getDocsFromServer).mockRejectedValue(offline);
  jest.mocked(getDoc).mockRejectedValue(offline);
};

let client: ReturnType<typeof createTestQueryClient>;
let tree: renderer.ReactTestRenderer;
const mount = () => act(async () => {
  tree = renderer.create(withQueryClient(
    <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 0, left: 0, right: 0 }}><RootLayout /></SafeAreaInsetsContext.Provider>, client));
});
const reload = () => act(async () => { await client.invalidateQueries({ queryKey: queryKeys.spaces("u1") }); });
const form = () => tree.root.findAllByType(TextInput);

beforeEach(() => {
  resetStore();
  seedStore({ activeSpaceId: "personal" });
  client = createTestQueryClient();
});
afterEach(() => {
  act(() => tree.unmount());
  client.clear();
});

it("releer los espacios sin red conserva la app y lo escrito en el formulario", async () => {
  connect();
  await mount();
  act(() => form()[0].props.onChangeText("Mercado del sábado"));
  disconnect();
  await reload();
  expect(client.getQueryState(queryKeys.spaces("u1"))?.status).toBe("error");
  expect(form()[0]?.props.value).toBe("Mercado del sábado");
});

it("si el servidor confirma que el espacio ya no está, la app se cierra", async () => {
  connect();
  await mount();
  expect(form()).toHaveLength(1);
  jest.mocked(getDocs).mockResolvedValue({ docs: [] } as never);
  jest.mocked(getDocsFromServer).mockResolvedValue({ docs: [] } as never);
  await reload();
  expect(form()).toHaveLength(0);
});

it("si nunca hubo datos, sin red no abre la app", async () => {
  disconnect();
  await mount();
  expect(form()).toHaveLength(0);
});
