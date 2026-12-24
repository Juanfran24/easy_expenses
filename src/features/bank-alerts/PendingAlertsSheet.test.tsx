import React from "react";
import { Platform } from "react-native";
import { act } from "react-test-renderer";
import { formatMoney } from "@/src/domain/money";
import type { UserSpace } from "@/src/features/spaces";
import { saveImportedTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { listDetectedDrafts, saveDetectedDraft, type DetectedDraft } from "./drafts/draftStore";
import { PendingAlertsEntry } from "./PendingAlertsEntry";
import { PendingAlertsSheet } from "./PendingAlertsSheet";
import { button, flush, hasText, makeSpace, press, pressLabel, render } from "./test/bankAlertTestHelpers";

const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock("expo-notifications", () => ({
  addNotificationReceivedListener: () => ({ remove: () => undefined }),
  getPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  AndroidImportance: { HIGH: 6 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
let mockActiveSpace: UserSpace | null = null;
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: mockActiveSpace }) }));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({ saveImportedTransaction: jest.fn() }));
type ReviewProps = { draft: unknown; attemptId?: string; onClose: () => void; onSaved: (id: string) => void };
const mockReview = jest.fn<null, [ReviewProps]>(() => null);
jest.mock("./BankAlertReview", () => ({ BankAlertReview: (props: ReviewProps) => mockReview(props) }));

const draft = (amountMinor: number, merchant = "TIENDA QA") =>
  ({ civilDate: "2026-12-03", civilTime: "10:15", amountMinor, merchant });
let platform: jest.ReplaceProperty<typeof Platform.OS>;

beforeEach(() => {
  mockStore.clear();
  mockReview.mockClear();
  (saveImportedTransaction as jest.Mock).mockReset();
  mockActiveSpace = { space: makeSpace(), role: "owner" };
  platform = jest.replaceProperty(Platform, "OS", "android");
});
afterEach(() => platform.restore());

const savedDrafts = async () => [
  (await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: draft(4_000) }, Date.now() - 1_000))!,
  (await saveDetectedDraft({ uid: "u1", spaceId: "space-1", draft: { civilDate: "2026-12-04", amountMinor: 9_000 } }, Date.now()))!,
] as DetectedDraft[];

it("lista monto, fecha y comercio de cada borrador", async () => {
  const drafts = await savedDrafts();
  const tree = await render(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={drafts}
    onClose={jest.fn()} onChanged={jest.fn()} />);
  expect(hasText(tree, formatMoney(4_000, "COP"))).toBe(true);
  expect(hasText(tree, "3 dic. 2026, 10:15 a. m.")).toBe(true);
  expect(hasText(tree, "TIENDA QA")).toBe(true);
  expect(hasText(tree, formatMoney(9_000, "COP"))).toBe(true);
  expect(hasText(tree, "4 dic. 2026")).toBe(true);
  expect(hasText(tree, "Comercio sin identificar")).toBe(true);
  act(() => tree.unmount());
});

it("cada botón dice de qué alerta es", async () => {
  const drafts = await savedDrafts();
  const tree = await render(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={drafts}
    onClose={jest.fn()} onChanged={jest.fn()} />);
  const labels = tree.root
    .findAll(({ type, props }) => typeof type === "string" && props.accessibilityRole === "button")
    .map(({ props }) => props.accessibilityLabel).filter((label) => label !== "Cerrar");
  const first = `${formatMoney(4_000, "COP")}, TIENDA QA, 3 dic. 2026, 10:15 a. m.`;
  const second = `${formatMoney(9_000, "COP")}, Comercio sin identificar, 4 dic. 2026`;
  expect(labels).toEqual([`Revisar: ${first}`, `Descartar: ${first}`, `Revisar: ${second}`, `Descartar: ${second}`]);
  act(() => tree.unmount());
});

it("al guardar desde la revisión consume el borrador y refresca el contador", async () => {
  const [first] = await savedDrafts();
  const tree = await render(<PendingAlertsEntry />);
  expect(hasText(tree, "Por revisar (2)")).toBe(true);
  await pressLabel(tree, "Por revisar (2)");
  // Newest first: the second saved draft is listed first.
  await press(tree, "Revisar", 1);
  // The draft id is the write id, so a reopened draft can never create a second movement.
  expect(mockReview).toHaveBeenLastCalledWith(expect.objectContaining({ draft: first.draft, attemptId: first.id }));
  await act(async () => mockReview.mock.lastCall![0].onSaved("tx-1"));
  await flush();
  expect((await listDetectedDrafts("u1", "space-1")).map(({ id }) => id)).not.toContain(first.id);
  expect(hasText(tree, "Por revisar (1)")).toBe(true);
  act(() => tree.unmount());
});

it("Descartar pide confirmación y cancelar conserva el borrador", async () => {
  const drafts = await savedDrafts();
  const onChanged = jest.fn();
  const tree = await render(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={drafts}
    onClose={jest.fn()} onChanged={onChanged} />);
  await press(tree, "Descartar", 0);
  expect(hasText(tree, "Descartar alerta")).toBe(true);
  expect(hasText(tree, `Se quitará la alerta de ${formatMoney(4_000, "COP")} del 3 dic. 2026, 10:15 a. m. y no se registrará ningún movimiento. No podrás recuperarla.`)).toBe(true);
  await press(tree, "Conservar");
  expect(hasText(tree, "Descartar alerta")).toBe(false);
  expect(await listDetectedDrafts("u1", "space-1")).toHaveLength(2);
  expect(onChanged).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("confirmar el descarte consume solo ese borrador, sin escribir en Firestore", async () => {
  const drafts = await savedDrafts();
  const onChanged = jest.fn();
  const tree = await render(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={drafts}
    onClose={jest.fn()} onChanged={onChanged} />);
  await press(tree, "Descartar", 0);
  await press(tree, "Sí, descartar");
  expect(hasText(tree, "Descartar alerta")).toBe(false);
  expect((await listDetectedDrafts("u1", "space-1")).map(({ id }) => id)).toEqual([drafts[1].id]);
  expect(onChanged).toHaveBeenCalledTimes(1);
  expect(saveImportedTransaction).not.toHaveBeenCalled();
  expect(mockReview).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("si falla la lectura del borrador, libera los botones y avisa", async () => {
  const drafts = await savedDrafts();
  const read = jest.spyOn(jest.requireActual<typeof import("./drafts/draftStore")>("./drafts/draftStore"), "getDetectedDraft")
    .mockRejectedValueOnce(new Error("keystore"));
  try {
    const tree = await render(<PendingAlertsSheet uid="u1" spaceId="space-1" drafts={drafts}
      onClose={jest.fn()} onChanged={jest.fn()} />);
    await press(tree, "Revisar", 0);
    expect(hasText(tree, "No pudimos abrir esta alerta. Inténtalo de nuevo.")).toBe(true);
    expect(mockReview).not.toHaveBeenCalled();
    expect(button(tree, "Revisar")!.props.disabled).toBe(false);
    expect(button(tree, "Revisar")!.props.loading).toBe(false);
    await press(tree, "Revisar", 0);
    expect(mockReview).toHaveBeenLastCalledWith(expect.objectContaining({ attemptId: drafts[0].id }));
    act(() => tree.unmount());
  } finally {
    read.mockRestore();
  }
});
