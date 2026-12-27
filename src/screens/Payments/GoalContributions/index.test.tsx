import React from "react";
import { FirebaseError } from "firebase/app";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text } from "react-native";
import { useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { AppDialog } from "@/src/components/AppDialog";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { TextField } from "@/src/components/TextField";
import { FilterChip } from "@/src/components/FilterChip";
import { SelectField } from "@/src/components/SelectField";
import { GoalHero } from "@/src/components/GoalCard";
import { useAccounts } from "@/src/features/accounts";
import { useContributeToGoal, useGoalContributions, useGoals, useUndoGoalContribution } from "@/src/features/goals";
import { GoalContributionAlreadySavedError } from "@/src/features/goals/goalInvariants";
import { useActiveSpace } from "@/src/features/spaces";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
import { PlanningForm } from "@/src/components/PlanningForm";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { seedStore } from "@/src/test/storeTestHelpers";
import GoalContributions from "./index";

jest.mock("@/src/features/spaces", () => ({ useActiveSpace: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useRoute: jest.fn(), usePreventRemove: jest.fn() })); jest.mock("@/src/utils", () => ({ ...jest.requireActual("@/src/utils"), Navigation: () => ({ goBack: jest.fn() }) })); jest.mock("@/src/features/accounts", () => ({ selectableAccounts: (items: unknown[]) => items, useAccounts: jest.fn() })); jest.mock("@/src/features/goals", () => ({ ...jest.requireActual("@/src/features/goals/goalProgressSelector"), useGoals: jest.fn(), useGoalContributions: jest.fn(), useContributeToGoal: jest.fn(), useUndoGoalContribution: jest.fn() }));
const query = (data: unknown[]) => ({ data, error: null, isLoading: false, refetch: jest.fn() }); const mutateAsync = jest.fn().mockResolvedValue({}); const goal: SavingsGoal = { id: "g1", name: "Viaje", targetAmountMinor: 100, currency: "COP", linkedAccountId: "dest", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
const undo = jest.fn();
const Screen = () => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><ThemeProvider><GoalContributions /></ThemeProvider></SafeAreaProvider>;
const setSpace = (id: string, role?: "editor" | "viewer") => {
  seedStore({ activeSpaceId: id });
  (useActiveSpace as jest.Mock).mockReturnValue({ activeSpaceId: id, activeSpace: role ? { role, space: { id } } : null });
};
beforeEach(() => { setSpace("space-1", "editor"); (useRoute as jest.Mock).mockReturnValue({ params: { goalId: "g1" } }); (useGoals as jest.Mock).mockReturnValue(query([goal])); (useGoalContributions as jest.Mock).mockReturnValue(query([])); (useAccounts as jest.Mock).mockReturnValue(query([{ id: "source", name: "Origen", archivedAt: null }])); (useContributeToGoal as jest.Mock).mockReturnValue({ mutateAsync, isPending: false }); mutateAsync.mockClear(); (useUndoGoalContribution as jest.Mock).mockReturnValue({ mutateAsync: undo, isPending: false }); undo.mockReset().mockResolvedValue({}); });
it("muestra resumen, vacío y formulario", () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); expect(tree.root.findByType(GoalHero)).toBeTruthy(); expect(tree.root.findByType(EmptyState).props.title).toContain("aún no tiene aportes"); expect(tree.root.findAllByType(AmountField)).toHaveLength(1); act(() => tree.unmount()); });
it("si la meta ya no existe se puede volver", () => {
  (useGoals as jest.Mock).mockReturnValue(query([]));
  let tree!: ReturnType<typeof renderer.create>;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findAllByType(Text).some((node) => String(node.props.children).startsWith("No encontramos esta meta"))).toBe(true);
  expect(tree.root.findByType(PlanningForm).props.onBack).toEqual(expect.any(Function));
  act(() => tree.unmount());
});
it("registra aporte manual", async () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); act(() => tree.root.findByType(AmountField).props.onChangeAmount(25)); const button = tree.root.findAllByType(AppButton).find((item) => item.props.title === "Aportar")!; await act(async () => { await button.props.onPress(); }); expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ goalId: "g1", source: "manual", amountMinor: 25 })); act(() => tree.unmount()); });
it.each([
  ["paused", "Esta meta está en pausa. Reactívala en «Editar meta» para aportar."],
  ["completed", "Ya completaste esta meta: no recibe más aportes."],
  ["archived", "Esta meta está archivada: ya no recibe aportes."],
] as const)("oculta aportar cuando la meta está %s y dice por qué", (status, reason) => { (useGoals as jest.Mock).mockReturnValue(query([{ ...goal, status }])); let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); expect(tree.root.findAllByType(AmountField)).toHaveLength(0); expect(tree.root.findAllByType(Text).some((node) => node.props.children === reason)).toBe(true); act(() => tree.unmount()); });

it("muestra la cuenta de origen solo para transferencias y conserva el aporte vinculado", async () => {
  (useAccounts as jest.Mock).mockReturnValue(query([{ id: "source", name: "Origen" }, { id: "dest", name: "Destino" }]));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(AmountField).props.appearance).toBe("hero");
  expect(tree.root.findAllByType(SelectField)).toHaveLength(0);
  const transfer = tree.root.findAllByType(FilterChip).find((chip) => chip.props.label === "Pasar de una cuenta")!;
  act(() => transfer.props.onPress());
  const account = tree.root.findByType(SelectField);
  expect(account.props.options).toEqual([{ label: "Origen", value: "source" }]);
  act(() => {
    account.props.onChange("source");
    tree.root.findByType(AmountField).props.onChangeAmount(25);
  });
  const submit = tree.root.findAllByType(AppButton).find((button) => button.props.title === "Aportar")!;
  await act(async () => { await submit.props.onPress(); });
  expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ goalId: "g1", source: "transfer", sourceAccountId: "source", amountMinor: 25 }));
  act(() => tree.unmount());
});

it.each([
  ["la meta", useGoals],
  ["los aportes", useGoalContributions],
])("sin red y sin %s dice que falta conexión, no que la meta no existe", (_label, hook) => {
  const refetch = jest.fn();
  (hook as jest.Mock).mockReturnValue({ data: undefined, error: new FirebaseError("unavailable", "offline"), isLoading: false, refetch });
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(ErrorState).props.message).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
  act(() => { void tree.root.findByType(ErrorState).props.onRetry(); });
  expect(refetch).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it.each([
  ["con conexión, que no está", null, "No encontramos esta meta. Puede que alguien la haya eliminado."],
  ["sin conexión, que la revise", new FirebaseError("unavailable", "offline"), "No pudimos abrir esta meta. Revisa tu conexión e inténtalo de nuevo."],
])("si la meta no aparece, dice %s", (_name, error, message) => {
  (useGoals as jest.Mock).mockReturnValue({ ...query([]), error });
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(ErrorState).props.message).toBe(message);
  act(() => tree.unmount());
});

it("limita la nota a lo que aceptan las reglas", () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  act(() => tree.root.find(({ props }) => props.accessibilityRole === "button" && String(props.accessibilityLabel).startsWith("Fecha y nota") && !!props.onPress).props.onPress());
  expect(tree.root.findAllByType(TextField).find(({ props }) => props.label === "Nota (opcional)")!.props.maxLength).toBe(1000);
  act(() => tree.unmount());
});

describe("aporte sin confirmar", () => {
  let alert: jest.SpyInstance;
  beforeEach(() => { alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined); });
  afterEach(() => alert.mockRestore());
  const contribute = (tree: renderer.ReactTestRenderer) =>
    act(async () => { await tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Aportar")!.props.onPress(); });
  const attempts = () => mutateAsync.mock.calls.map(([input]) => input.attempt);

  it("lo avisa, conserva el formulario y reintenta con el mismo intento; el siguiente aporte usa otro", async () => {
    const error = new UnconfirmedWriteError(new Promise(() => {}));
    mutateAsync.mockRejectedValueOnce(error);
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Screen />); });
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(25));
    await contribute(tree);
    expect(alert).toHaveBeenCalledWith("Cambio sin confirmar", error.message);
    expect(tree.root.findByType(AmountField).props.amountMinor).toBe(25);

    await contribute(tree);
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(30));
    await contribute(tree);
    const [first, retry, next] = attempts();
    expect(first).toBeDefined();
    expect(retry).toBe(first);
    expect(next).not.toBe(first);
    act(() => tree.unmount());
  });

  it("si el anterior sí llegó con otros datos, lo explica y el siguiente es un aporte nuevo", async () => {
    const error = new GoalContributionAlreadySavedError();
    mutateAsync.mockRejectedValueOnce(error);
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Screen />); });
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(25));
    await contribute(tree);
    expect(alert).toHaveBeenCalledWith("Aporte ya registrado", error.message);
    await contribute(tree);
    expect(attempts()[1]).not.toBe(attempts()[0]);
    act(() => tree.unmount());
  });

  it("no enseña el mensaje en inglés de Firebase", async () => {
    mutateAsync.mockRejectedValueOnce(new FirebaseError("unavailable", "Failed to get document because the client is offline."));
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Screen />); });
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(25));
    await contribute(tree);
    expect(alert).toHaveBeenCalledWith("No se guardó el aporte", "Revisa tu conexión e inténtalo de nuevo.");
    act(() => tree.unmount());
  });
});

it("permite al viewer consultar progreso y aportes registrados sin campos de escritura", () => {
  setSpace("space-1", "viewer");
  (useGoalContributions as jest.Mock).mockReturnValue(query([
    { id: "a1", goalId: "g1", amountMinor: 25, currency: "COP", source: "manual", occurredAt: new Date("2026-08-15T12:00:00Z"), note: "Nota de prueba" },
  ]));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalHero).props.goal.id).toBe("g1");
  expect(tree.root.findAllByType(Text).some(({ props }) => props.children === "Nota de prueba")).toBe(true);
  expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  expect(mutateAsync).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

describe("deshacer un aporte", () => {
  const manual = { id: "manual", goalId: "g1", amountMinor: 200_000, currency: "COP", source: "manual", occurredAt: new Date("2026-12-15T12:00:00Z") };
  const transfer = { ...manual, id: "transfer", amountMinor: 50_000, source: "transfer", sourceAccountId: "source", transactionId: "tx", occurredAt: new Date("2026-12-24T12:00:00Z") };
  const MANUAL = "Deshacer el aporte de $\u00a0200.000 del 15 dic. 2026";
  const TRANSFER = "Deshacer el aporte de $\u00a050.000 del 24 dic. 2026";
  let tree!: renderer.ReactTestRenderer;
  let alert: jest.SpyInstance;
  const undoButtons = () => tree.root.findAll(({ props }) => typeof props.onPress === "function" && String(props.accessibilityLabel).startsWith("Deshacer el aporte"));
  const ask = (label: string) => act(() => undoButtons().find(({ props }) => props.accessibilityLabel === label)!.props.onPress());
  const dialog = () => tree.root.findAllByType(ConfirmDialog).find(({ props }) => props.title === "¿Deshacer este aporte?")!;
  const confirm = () => act(async () => { await dialog().props.onConfirm(); });
  const mount = () => act(() => { tree = renderer.create(<Screen />); });

  beforeEach(() => {
    (useGoalContributions as jest.Mock).mockReturnValue(query([manual, transfer]));
    alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
  });
  afterEach(() => { act(() => tree.unmount()); alert.mockRestore(); });

  it("una transferencia dice cómo queda la meta y a qué cuenta vuelve la plata, y deshace al confirmar", async () => {
    mount();
    ask(TRANSFER);
    expect(undo).not.toHaveBeenCalled();
    expect(dialog().props).toMatchObject({
      visible: true, tone: "destructive", cancelLabel: "Volver", confirmLabel: "Deshacer",
      message: "Viaje quedará con $\u00a0200.000. También se anula la transferencia y los $\u00a050.000 vuelven a Origen.",
    });
    await confirm();
    expect(undo).toHaveBeenCalledWith("transfer");
    expect(dialog().props.visible).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });

  it("un aporte manual solo dice cómo queda la meta, y Volver no cambia nada", () => {
    mount();
    ask(MANUAL);
    expect(dialog().props.message).toBe("Viaje quedará con $\u00a050.000.");
    act(() => dialog().props.onCancel());
    expect(dialog().props.visible).toBe(false);
    expect(undo).not.toHaveBeenCalled();
  });

  it("si ya no se conoce la cuenta, no la nombra", () => {
    (useAccounts as jest.Mock).mockReturnValue(query([]));
    mount();
    ask(TRANSFER);
    expect(dialog().props.message).toContain("vuelven a la cuenta de origen.");
  });

  it("bloquea los botones mientras guarda", () => {
    (useUndoGoalContribution as jest.Mock).mockReturnValue({ mutateAsync: undo, isPending: true });
    mount();
    ask(MANUAL);
    expect(dialog().props.loading).toBe(true);
  });

  it.each([
    ["sin confirmar", new UnconfirmedWriteError(new Promise(() => {})), "Cambio sin confirmar", expect.stringContaining("No pudimos confirmar")],
    ["rechazado", new FirebaseError("unavailable", "offline"), "No se pudo deshacer el aporte", "Sigue registrado. Revisa tu conexión e inténtalo de nuevo."],
  ])("avisa de un cambio %s y cierra la pregunta", async (_label, error, title, message) => {
    undo.mockRejectedValue(error);
    mount();
    ask(TRANSFER);
    await confirm();
    expect(alert).toHaveBeenCalledWith(title, message);
    expect(dialog().props.visible).toBe(false);
  });

  it("quien solo mira no ve Deshacer, y perder el permiso cierra la pregunta", async () => {
    mount();
    ask(TRANSFER);
    const retained = dialog().props.onConfirm;
    act(() => { setSpace("space-1", "viewer"); tree.update(<Screen />); });
    expect(undoButtons()).toHaveLength(0);
    expect(dialog().props.visible).toBe(false);
    await act(async () => { await retained(); });
    expect(undo).not.toHaveBeenCalled();
    act(() => { setSpace("space-1", "editor"); tree.update(<Screen />); });
    expect(dialog().props.visible).toBe(false);
  });

  it("con los montos ocultos no los escribe ni los lee en voz alta", () => {
    act(() => useHiddenAmounts.setState({ hidden: true }));
    mount();
    ask("Deshacer el aporte de monto oculto del 24 dic. 2026");
    expect(dialog().props.message).toBe("Viaje quedará con $\u00a0••••••. También se anula la transferencia y los $\u00a0•••••• vuelven a Origen.");
  });
});

it("no reutiliza la meta ni el borrador de A aunque B tenga una meta con el mismo id", async () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalHero).props.goal.name).toBe("Viaje");
  act(() => tree.root.findByType(AmountField).props.onChangeAmount(25));
  const save = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Aportar")!.props.onPress;

  act(() => { setSpace("space-2"); tree.update(<Screen />); });
  expect(tree.root.findAllByType(GoalHero)).toHaveLength(0);
  act(() => {
    setSpace("space-2", "editor");
    (useGoals as jest.Mock).mockReturnValue(query([{ ...goal, name: "Meta del espacio B" }]));
    tree.update(<Screen />);
  });
  expect(tree.root.findAllByType(GoalHero)).toHaveLength(0);
  expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
  await act(async () => save());
  expect(mutateAsync).not.toHaveBeenCalled();
  act(() => tree.unmount());

  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalHero).props.goal.name).toBe("Meta del espacio B");
  expect(tree.root.findByType(AmountField).props.amountMinor).toBeNull();
  act(() => tree.unmount());
});
