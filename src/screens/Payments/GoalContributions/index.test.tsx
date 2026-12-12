import React from "react";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text } from "react-native";
import { useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { EmptyState } from "@/src/components/EmptyState";
import { FilterChip } from "@/src/components/FilterChip";
import { SelectField } from "@/src/components/SelectField";
import GoalCard from "@/src/components/GoalCard";
import { useAccounts } from "@/src/features/accounts";
import { useContributeToGoal, useGoalContributions, useGoals } from "@/src/features/goals";
import { useActiveSpace } from "@/src/features/spaces";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { seedStore } from "@/src/test/storeTestHelpers";
import GoalContributions from "./index";

jest.mock("@/src/features/spaces", () => ({ useActiveSpace: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useRoute: jest.fn(), usePreventRemove: jest.fn() })); jest.mock("@/src/utils", () => ({ ...jest.requireActual("@/src/utils"), Navigation: () => ({ goBack: jest.fn() }) })); jest.mock("@/src/features/accounts", () => ({ selectableAccounts: (items: unknown[]) => items, useAccounts: jest.fn() })); jest.mock("@/src/features/goals", () => ({ ...jest.requireActual("@/src/features/goals/goalProgressSelector"), useGoals: jest.fn(), useGoalContributions: jest.fn(), useContributeToGoal: jest.fn() }));
const query = (data: unknown[]) => ({ data, error: null, isLoading: false, refetch: jest.fn() }); const mutateAsync = jest.fn().mockResolvedValue({}); const goal: SavingsGoal = { id: "g1", name: "Viaje", targetAmountMinor: 100, currency: "COP", linkedAccountId: "dest", icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
const Screen = () => <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><ThemeProvider><GoalContributions /></ThemeProvider></SafeAreaProvider>;
const setSpace = (id: string, role?: "editor" | "viewer") => {
  seedStore({ activeSpaceId: id });
  (useActiveSpace as jest.Mock).mockReturnValue({ activeSpaceId: id, activeSpace: role ? { role, space: { id } } : null });
};
beforeEach(() => { setSpace("space-1", "editor"); (useRoute as jest.Mock).mockReturnValue({ params: { goalId: "g1" } }); (useGoals as jest.Mock).mockReturnValue(query([goal])); (useGoalContributions as jest.Mock).mockReturnValue(query([])); (useAccounts as jest.Mock).mockReturnValue(query([{ id: "source", name: "Origen", archivedAt: null }])); (useContributeToGoal as jest.Mock).mockReturnValue({ mutateAsync, isPending: false }); mutateAsync.mockClear(); });
it("muestra resumen, vacío y formulario", () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); expect(tree.root.findByType(GoalCard)).toBeTruthy(); expect(tree.root.findByType(EmptyState).props.title).toContain("aún no tiene aportes"); expect(tree.root.findAllByType(AmountField)).toHaveLength(1); act(() => tree.unmount()); });
it("registra aporte manual", async () => { let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); act(() => tree.root.findByType(AmountField).props.onChangeAmount(25)); const button = tree.root.findAllByType(AppButton).find((item) => item.props.title === "Aportar")!; await act(async () => { await button.props.onPress(); }); expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ goalId: "g1", source: "manual", amountMinor: 25 })); act(() => tree.unmount()); });
it("oculta aportar cuando la meta no está activa", () => { (useGoals as jest.Mock).mockReturnValue(query([{ ...goal, status: "paused" }])); let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<Screen />); }); expect(tree.root.findAllByType(AmountField)).toHaveLength(0); expect(tree.root.findAllByType(Text).some((node) => node.props.children === "La meta debe estar activa para recibir aportes.")).toBe(true); act(() => tree.unmount()); });

it("muestra la cuenta de origen solo para transferencias y conserva el aporte vinculado", async () => {
  (useAccounts as jest.Mock).mockReturnValue(query([{ id: "source", name: "Origen" }, { id: "dest", name: "Destino" }]));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(AmountField).props.appearance).toBe("hero");
  expect(tree.root.findAllByType(SelectField)).toHaveLength(0);
  const transfer = tree.root.findAllByType(FilterChip).find((chip) => chip.props.label === "Transferencia")!;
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

it("permite al viewer consultar progreso y aportes registrados sin campos de escritura", () => {
  setSpace("space-1", "viewer");
  (useGoalContributions as jest.Mock).mockReturnValue(query([
    { id: "a1", goalId: "g1", amountMinor: 25, currency: "COP", source: "manual", occurredAt: new Date("2026-08-15T12:00:00Z"), note: "Nota de prueba" },
  ]));
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalCard).props.goal.id).toBe("g1");
  expect(tree.root.findAllByType(Text).some(({ props }) => props.children === "Nota de prueba")).toBe(true);
  expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  expect(mutateAsync).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("no reutiliza la meta ni el borrador de A aunque B tenga una meta con el mismo id", async () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalCard).props.goal.name).toBe("Viaje");
  act(() => tree.root.findByType(AmountField).props.onChangeAmount(25));
  const save = tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Aportar")!.props.onPress;

  act(() => { setSpace("space-2"); tree.update(<Screen />); });
  expect(tree.root.findAllByType(GoalCard)).toHaveLength(0);
  act(() => {
    setSpace("space-2", "editor");
    (useGoals as jest.Mock).mockReturnValue(query([{ ...goal, name: "Meta del espacio B" }]));
    tree.update(<Screen />);
  });
  expect(tree.root.findAllByType(GoalCard)).toHaveLength(0);
  expect(tree.root.findAllByType(AmountField)).toHaveLength(0);
  await act(async () => save());
  expect(mutateAsync).not.toHaveBeenCalled();
  act(() => tree.unmount());

  act(() => { tree = renderer.create(<Screen />); });
  expect(tree.root.findByType(GoalCard).props.goal.name).toBe("Meta del espacio B");
  expect(tree.root.findByType(AmountField).props.amountMinor).toBeNull();
  act(() => tree.unmount());
});
