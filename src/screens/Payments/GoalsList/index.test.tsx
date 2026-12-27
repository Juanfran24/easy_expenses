import React from "react";
import { FirebaseError } from "firebase/app";
import renderer, { act } from "react-test-renderer";
import { PlanAddButton } from "../PlanAddButton";
import { PlanEmptyState } from "../PlanEmptyState";
import { AppButton } from "@/src/components/AppButton";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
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
  it("muestra skeleton y error en sus estados", () => { (useGoals as jest.Mock).mockReturnValue(query([], { data: undefined, isLoading: true })); let tree!: ReturnType<typeof renderer.create>; act(() => { tree = renderer.create(<GoalsList />); }); expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0); expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0); act(() => tree.unmount()); (useGoals as jest.Mock).mockReturnValue(query([], { data: undefined, error: new Error("boom") })); act(() => { tree = renderer.create(<GoalsList />); }); expect(tree.root.findByType(ErrorState)).toBeTruthy(); act(() => tree.unmount()); });
  it("sin red y sin las metas o sus aportes, lo dice y deja reintentar", () => {
    const refetch = jest.fn();
    const missing = query([], { data: undefined, error: new FirebaseError("unavailable", "offline"), refetch });
    (useGoals as jest.Mock).mockReturnValue(query([goal("Viaje")]));
    (useGoalContributions as jest.Mock).mockReturnValue(missing);
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<GoalsList />); });
    expect(tree.root.findByType(ErrorState).props.message).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(tree.root.findAllByType(GoalCard)).toHaveLength(0);
    act(() => { void tree.root.findByType(ErrorState).props.onRetry(); });
    expect(refetch).toHaveBeenCalledTimes(1);

    (useGoals as jest.Mock).mockReturnValue(missing);
    act(() => tree.update(<GoalsList />));
    expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0);
    act(() => tree.unmount());
  });
  it("sin red conserva las metas ya cargadas", () => {
    (useGoals as jest.Mock).mockReturnValue(query([goal("Viaje")], { error: new FirebaseError("unavailable", "offline") }));
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<ThemeProvider><GoalsList /></ThemeProvider>); });
    expect(tree.root.findAllByType(GoalCard)).toHaveLength(1);
    expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
    act(() => tree.unmount());
  });
  it.each([
    ["sin metas", []],
    ["con todas archivadas", [goal("Archivada", "archived")]],
  ])("%s explica para qué sirven y ofrece un solo botón para crear", (_label, goals) => {
    (useGoals as jest.Mock).mockReturnValue(query(goals));
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<GoalsList />); });
    expect(tree.root.findByType(PlanEmptyState).props.title).toBe("Ahorra para algo que te importa");
    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    expect(tree.root.findAllByType(AppButton).map(({ props }) => props.title)).toEqual(["Crear meta"]);
    act(() => tree.root.findByType(AppButton).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateGoal", undefined);

    act(() => tree.update(<GoalsList canCreate={false} />));
    expect(tree.root.findByType(EmptyState).props.title).toBe("Aún no hay metas de ahorro.");
    expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    act(() => tree.unmount());
  });
  it("con metas, crear queda en el botón de abajo", () => {
    (useGoals as jest.Mock).mockReturnValue(query([goal("Viaje")]));
    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<ThemeProvider><GoalsList /></ThemeProvider>); });
    act(() => tree.root.findByType(PlanAddButton).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateGoal", undefined);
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
