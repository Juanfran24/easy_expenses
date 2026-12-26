import React from "react";
import renderer, { act } from "react-test-renderer";
import { Pressable } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { PlanningForm } from "@/src/components/PlanningForm";
import { TextField } from "@/src/components/TextField";
import { useAccounts } from "@/src/features/accounts";
import { useCreateGoal, useDeleteGoal, useSetGoalStatus, useUpdateGoal } from "@/src/features/goals";
import { useActiveSpace } from "@/src/features/spaces";
import { SavingsGoal, serializeSavingsGoal } from "@/src/models/SavingsGoal";
import { RootStackParamList } from "@/src/navigation";
import { createNavigationMock } from "@/src/test/navigationMock";
import { seedStore } from "@/src/test/storeTestHelpers";
import { FirebaseError } from "firebase/app";
import { AppDialog } from "@/src/components/AppDialog";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import CreateGoal from "./index";

const mockNavigation = createNavigationMock(); let params: RootStackParamList["CreateGoal"];
jest.mock("@/src/utils", () => ({ Navigation: () => mockNavigation })); jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useRoute: jest.fn(), usePreventRemove: jest.fn() }));
jest.mock("@/src/features/accounts", () => ({ selectableAccounts: (items: unknown[]) => items, useAccounts: jest.fn() })); jest.mock("@/src/features/spaces", () => ({ useActiveSpace: jest.fn() })); jest.mock("@/src/features/goals", () => ({ useCreateGoal: jest.fn(), useUpdateGoal: jest.fn(), useSetGoalStatus: jest.fn(), useDeleteGoal: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
const mutation = () => ({ mutateAsync: jest.fn().mockResolvedValue({}), isPending: false }); let create: ReturnType<typeof mutation>; let update: ReturnType<typeof mutation>; let status: ReturnType<typeof mutation>; let remove: ReturnType<typeof mutation>;
const goal: SavingsGoal = { id: "g1", name: "Viaje", targetAmountMinor: 100, currency: "COP", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
const Screen = () => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><CreateGoal /></SafeAreaProvider>;
const setSpace = (id: string, role: "owner" | "editor" | "viewer") => {
  seedStore({ activeSpaceId: id });
  (useActiveSpace as jest.Mock).mockReturnValue({ activeSpaceId: id, activeSpace: { role, space: { id, baseCurrency: "COP" } } });
};
beforeEach(() => { params = undefined; setSpace("space-1", "owner"); (useRoute as jest.Mock).mockImplementation(() => ({ params } as RouteProp<RootStackParamList, "CreateGoal">)); (useAccounts as jest.Mock).mockReturnValue({ data: [] }); create = mutation(); update = mutation(); status = mutation(); remove = mutation(); (useCreateGoal as jest.Mock).mockReturnValue(create); (useUpdateGoal as jest.Mock).mockReturnValue(update); (useSetGoalStatus as jest.Mock).mockReturnValue(status); (useDeleteGoal as jest.Mock).mockReturnValue(remove); });
const fill = (tree: ReturnType<typeof renderer.create>) => { const nameField = tree.root.findAllByType(TextField).find((field) => field.props.label === "Nombre")!; act(() => nameField.props.onChangeText("Casa")); act(() => tree.root.findByType(AmountField).props.onChangeAmount(500)); };
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;
const optionByLabel = (tree: renderer.ReactTestRenderer, label: string) =>
  tree.root.findAllByType(PressableType).find((item) => item.props.accessibilityLabel === label)!;

it("crea una meta con las nuevas opciones y actualiza el emblema", async () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  fill(tree);
  expect(tree.root.findByType(PlanningForm).props.emblem).toEqual({ icon: "savings", color: "#37CAA0" });
  act(() => optionByLabel(tree, "Cuenta y personalización").props.onPress());
  act(() => {
    optionByLabel(tree, "Ícono: Remodelación").props.onPress();
    optionByLabel(tree, "Color: Dorado").props.onPress();
  });
  expect(optionByLabel(tree, "Ícono: Remodelación").props.accessibilityState.selected).toBe(true);
  expect(optionByLabel(tree, "Color: Dorado").props.accessibilityState.selected).toBe(true);
  expect(tree.root.findByType(PlanningForm).props.emblem).toEqual({ icon: "construction", color: "#FACC15" });
  const button = tree.root.findAllByType(AppButton).find((item) => item.props.title === "Crear meta")!;
  await act(async () => { await button.props.onPress(); });
  expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
    name: "Casa", targetAmountMinor: 500, currency: "COP", icon: "construction", color: "#FACC15",
  }));
  expect(mockNavigation.goBack).toHaveBeenCalled();
  act(() => tree.unmount());
});

it("conserva el icono y el color de una meta existente aunque no estén en el catálogo", async () => {
  params = { goal: serializeSavingsGoal({ ...goal, icon: "stars", color: "#DDAACC" }) };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  fill(tree);
  const button = tree.root.findAllByType(AppButton).find((item) => item.props.title === "Guardar cambios")!;
  await act(async () => { await button.props.onPress(); });
  expect(update.mutateAsync).toHaveBeenCalledWith({
    goalId: goal.id, patch: expect.objectContaining({ icon: "stars", color: "#DDAACC" }),
  });
  act(() => tree.unmount());
});
it("edita, pausa y confirma eliminar sin borrar históricos", async () => {
  params = { goal: serializeSavingsGoal(goal) };
  let tree!: ReturnType<typeof renderer.create>;
  act(() => { tree = renderer.create(<Screen />); });
  const management = tree.root.find((item) => item.props.accessibilityLabel === "Administrar meta" && typeof item.props.onPress === "function");
  act(() => management.props.onPress());
  const buttons = tree.root.findAllByType(AppButton);
  await act(async () => { await buttons.find((item) => item.props.title === "Pausar meta")!.props.onPress(); });
  expect(status.mutateAsync).toHaveBeenCalledWith({ goalId: "g1", status: "paused" });
  act(() => buttons.find((item) => item.props.title === "Eliminar meta")!.props.onPress());
  const dialog = tree.root.findByType(ConfirmDialog);
  expect(dialog.props.message).toBe("Se borrará «Viaje». Tus movimientos no cambian.");
  await act(async () => { await dialog.props.onConfirm(); });
  expect(remove.mutateAsync).toHaveBeenCalledWith("g1");
  act(() => tree.unmount());
});

it("al archivar avisa que no se puede deshacer y un rechazo no muestra el mensaje interno", async () => {
  params = { goal: serializeSavingsGoal(goal) };
  const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  status.mutateAsync.mockRejectedValueOnce(new Error('No se puede cambiar el estado de la meta de "archived" a "archived".'));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  act(() => tree.root.find((item) => item.props.accessibilityLabel === "Administrar meta" && typeof item.props.onPress === "function").props.onPress());
  act(() => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Archivar meta")!.props.onPress());
  const dialog = tree.root.findByType(ConfirmDialog);
  expect(dialog.props.message).toBe("Ya no verás «Viaje» en Metas y no podrás recuperarla. Tus movimientos no cambian.");
  await act(async () => { await dialog.props.onConfirm(); });
  expect(alert).toHaveBeenCalledWith("No se archivó la meta", "Revisa tu conexión e inténtalo de nuevo.");
  consoleError.mockRestore();
  act(() => tree.unmount());
});

it("no ofrece editar ni administrar metas a un viewer que ya está en el formulario", () => {
  params = { goal: serializeSavingsGoal(goal) };
  setSpace("space-1", "viewer");
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
  expect(tree.root.findAllByProps({ accessibilityLabel: "Administrar meta" })).toHaveLength(0);
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  act(() => tree.unmount());
});

it("oculta el borrador de A y no ejecuta confirmaciones retenidas bajo B", async () => {
  params = { goal: serializeSavingsGoal(goal) };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  fill(tree);
  const management = tree.root.find((item) => item.props.accessibilityLabel === "Administrar meta" && typeof item.props.onPress === "function");
  act(() => management.props.onPress());
  act(() => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Eliminar meta")!.props.onPress());
  const confirm = tree.root.findByType(ConfirmDialog).props.onConfirm;
  const save = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Guardar cambios")!.props.onPress;

  act(() => { setSpace("space-2", "editor"); tree.update(<Screen />); });
  expect(tree.root.findAllByType(TextField)).toHaveLength(0);
  expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
  await act(async () => { await save(); await confirm(); });
  expect(update.mutateAsync).not.toHaveBeenCalled();
  expect(remove.mutateAsync).not.toHaveBeenCalled();
  act(() => tree.unmount());

  params = undefined;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findAllByType(TextField).find(({ props }) => props.label === "Nombre")?.props.value).toBe("");
  fill(tree);
  const createButton = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Crear meta")!;
  await act(async () => createButton.props.onPress());
  expect(create.mutateAsync).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("al eliminar sin confirmación del servidor avisa y permite reintentar", async () => {
  params = { goal: serializeSavingsGoal(goal) };
  const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
  remove.mutateAsync.mockRejectedValueOnce(new UnconfirmedWriteError(new Promise(() => {})));
  mockNavigation.goBack.mockClear();
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  const management = tree.root.find((item) => item.props.accessibilityLabel === "Administrar meta" && typeof item.props.onPress === "function");
  act(() => management.props.onPress());
  const askDelete = () => act(() => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Eliminar meta" && props.variant === "text")!.props.onPress());
  askDelete();
  await act(async () => { await tree.root.findByType(ConfirmDialog).props.onConfirm(); });
  expect(alert).toHaveBeenCalledWith("Cambio sin confirmar", expect.stringContaining("No pudimos confirmar"));
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
  expect(mockNavigation.goBack).not.toHaveBeenCalled();

  askDelete();
  await act(async () => { await tree.root.findByType(ConfirmDialog).props.onConfirm(); });
  expect(remove.mutateAsync).toHaveBeenCalledTimes(2);
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("reintentar la creación usa el mismo intento y un fallo de Firebase no se muestra en inglés", async () => {
  const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
  create.mutateAsync.mockRejectedValueOnce(new FirebaseError("unavailable", "Failed to get document because the client is offline."));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  fill(tree);
  const save = () => act(async () => { await tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Crear meta")!.props.onPress(); });
  await save();
  expect(alert).toHaveBeenCalledWith("No se guardó la meta", "Revisa tu conexión e inténtalo de nuevo.");
  await save();
  const [first, second] = create.mutateAsync.mock.calls.map(([input]) => input.attempt);
  expect(first).toBeDefined();
  expect(second).toBe(first);
  act(() => tree.unmount());
});
