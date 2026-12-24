import React from "react";
import { Platform } from "react-native";
import { act } from "react-test-renderer";
import type { NotificationResponse } from "expo-notifications";
import { AppButton } from "@/src/components/AppButton";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { SelectField } from "@/src/components/SelectField";
import {
  ImportedTransactionAlreadySavedError,
  saveImportedTransaction,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { BankAlertNotificationHost } from "./BankAlertNotificationHost";
import { listDetectedDrafts, saveDetectedDraft, type DetectedDraft } from "./drafts/draftStore";
import { PendingAlertsSheet } from "./PendingAlertsSheet";
import { flush, hasText, makeSpace, press, render, type Tree } from "./test/bankAlertTestHelpers";

// Both entry points with the real review form: a draft whose movement was already
// committed is reopened, edited and saved again.

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
let mockTap: ((response: NotificationResponse) => void) | undefined;
jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "default",
  dismissNotificationAsync: async () => undefined,
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => undefined,
  addNotificationResponseReceivedListener: (listener: typeof mockTap) => {
    mockTap = listener;
    return { remove: () => undefined };
  },
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" }, workspaceStatus: "ready" }),
}));
const mockSpace = makeSpace();
jest.mock("@/src/features/spaces", () => ({
  useActiveSpace: () => ({ activeSpace: { space: mockSpace, role: "owner" }, isLoading: false, error: null }),
}));
jest.mock("@/src/features/accounts", () => ({
  useAccounts: () => ({ data: [{ id: "acc-1", name: "Nequi", currency: "COP" }] }),
}));
jest.mock("@/src/features/categories/hooks/useSaveSpaceCategory", () => ({ useSaveSpaceCategory: jest.fn() }));
jest.mock("@/src/features/categories/hooks/useSpaceCategories", () => ({
  useSpaceCategories: () => ({ data: [{ id: "cat-1", name: "Mercado", type: "expense" }] }),
}));
const mockNotice = jest.fn();
jest.mock("@/src/components/SuccessNotice", () => ({ useSuccessNotice: () => mockNotice }));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  ImportedExpenseValidationError: class extends Error {},
  ImportedTransactionAlreadySavedError: class extends Error {},
  listTransactionsPage: async () => ({ items: [], nextCursor: null }),
  newImportedExpenseId: jest.fn(),
  saveImportedTransaction: jest.fn(),
}));

jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const openFromTray = async (detected: DetectedDraft, client: ReturnType<typeof createTestQueryClient>) => {
  const tree = await render(withQueryClient(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={[detected]}
    onClose={jest.fn()} onChanged={jest.fn()} />, client));
  await press(tree, "Revisar");
  return tree;
};
const openFromNotice = async (detected: DetectedDraft, client: ReturnType<typeof createTestQueryClient>) => {
  const tree = await render(withQueryClient(<BankAlertNotificationHost introVisible={false} />, client));
  await act(async () => mockTap!({
    actionIdentifier: "default",
    notification: { date: 1, request: { identifier: "n", content: { data: { bankAlertDraftId: detected.id } } } },
  } as unknown as NotificationResponse));
  await flush();
  return tree;
};
const select = (tree: Tree, label: string) =>
  tree.root.findAllByType(SelectField).find((field) => field.props.label === label)!;

let platform: jest.ReplaceProperty<typeof Platform.OS>;
beforeEach(() => {
  mockStore.clear();
  act(() => { resetStore(); seedStore({ activeSpaceId: "space-1" }); });
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => platform.restore());

it.each([["la bandeja", openFromTray], ["el aviso", openFromNotice]])(
  "desde %s, un borrador ya registrado con otros datos se consume y cierra la revisión",
  async (_name, open) => {
    mockNotice.mockReset();
    const save = jest.mocked(saveImportedTransaction);
    save.mockReset().mockRejectedValue(new ImportedTransactionAlreadySavedError());
    const detected = (await saveDetectedDraft({
      uid: "u1", spaceId: "space-1", draft: { civilDate: "2026-12-03", civilTime: "10:15", amountMinor: 4_000 },
    }))!;
    const client = createTestQueryClient();
    const tree = await open(detected, client);
    expect(hasText(tree, "Revisar movimiento")).toBe(true);
    act(() => tree.root.findByType(SegmentedTabs).props.onChange("expense"));
    act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
    await flush();
    await press(tree, "Registrar gasto");

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][2]).toBe(detected.id);
    expect(mockNotice.mock.calls).toEqual([["Este movimiento ya estaba registrado"]]);
    expect(hasText(tree, "Revisar movimiento")).toBe(false);
    expect(tree.root.findAllByType(AppButton).some((node) => node.props.title === "Reintentar guardado")).toBe(false);
    expect(await listDetectedDrafts("u1", "space-1")).toEqual([]);
    act(() => tree.unmount());
    client.clear();
  },
);
