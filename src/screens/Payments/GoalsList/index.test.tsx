import React from "react";
import renderer, { act } from "react-test-renderer";
import { PlanAddButton } from "../PlanAddButton";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import GoalCard from "@/src/components/GoalCard";
import Skeleton from "@/src/components/Skeleton";
import { useGoalContributions, useGoals } from "@/src/features/goals";
import { SavingsGoal, serializeSavingsGoal } from "@/src/models/SavingsGoal";
import { createNavigationMock } from "@/src/test/navigationMock";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import GoalsList from "./index";

const mockNavigation = createNavigationMock(); jest.mock("@/src/utils", () => ({ ...jest.requireActual("@/src/utils"), Navigation: () => mockNavigation }));
jest.mock("@/src/features/goals", () => ({ ...jest.requireActual("@/src/features/goals/goalProgressSelector"), useGoals: jest.fn(), useGoalContributions: jest.fn() }));
const query = (data: unknown[] = [], overrides = {}) => ({ data, error: null, isLoading: false, refetch: jest.fn(), ...overrides });
const goal = (id: string, status: SavingsGoal["status"] = "active"): SavingsGoal => ({ id, name: id, targetAmountMinor: 100, currency: "COP", icon: "savings", color: "#37CAA0", status, createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 });
beforeEach(() => { mockNavigation.navigate.mockReset(); (useGoals as jest.Mock).mockReturnValue(query()); (useGoalContributions as jest.Mock).mockReturnValue(query()); });
describe("GoalsList", () => {
  it("muestra skeleton y error en sus estados", () => { (useGoals as jest.Mock).mockReturnValue(query([], { isLoading: true })); let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalsList />); }); expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0); act(() => tree.unmount()); (useGoals as jest.Mock).mockReturnValue(query([], { error: new Error("boom") })); act(() => { tree = renderer.create(<GoalsList />); }); expect(tree.root.findByType(ErrorState)).toBeTruthy(); act(() => tree.unmount()); });
  it("muestra vacío y navega a crear desde Crear meta", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<GoalsList />); });
    expect(tree.root.findByType(EmptyState).props.title).toContain("metas");
    const button = tree.root.findByType(PlanAddButton);
    expect(button.findAllByProps({ accessibilityLabel: "Crear meta" }).length).toBeGreaterThan(0);
    act(() => button.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateGoal", undefined);
    act(() => tree.update(<GoalsList canCreate={false} />));
    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    act(() => tree.unmount());
  });
  it("agrupa estados, omite archivadas y navega a aportes/editar", () => {
    const active = goal("Activa");
    (useGoals as jest.Mock).mockReturnValue(query([active, goal("Pausada", "paused"), goal("Completa", "completed"), goal("Archivada", "archived")]));
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<ThemeProvider><GoalsList /></ThemeProvider>); });
    const cards = tree.root.findAllByType(GoalCard);
    expect(cards.map((card) => card.props.goal.id)).toEqual(["Activa", "Pausada", "Completa"]);
    act(() => cards[0].props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("GoalContributions", { goalId: "Activa" });
    act(() => cards[0].props.onEditPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateGoal", { goal: serializeSavingsGoal(active) });
    act(() => tree.unmount());
  });
});
