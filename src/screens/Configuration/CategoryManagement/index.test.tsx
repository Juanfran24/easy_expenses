import React from "react";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { FilterChip } from "@/src/components/FilterChip";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import CategoryManagement from "./index";

const mockNavigate = jest.fn();
const mockMutateAsync = jest.fn();
let mockRole: "owner" | "viewer";
jest.mock("@/src/utils", () => ({ Navigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }) }));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: { space: { id: "s1" }, role: mockRole } }) }));
jest.mock("@/src/features/categories/hooks/useSaveSpaceCategory", () => ({ useSaveSpaceCategory: () => ({ mutateAsync: mockMutateAsync }) }));
jest.mock("@/src/features/categories/hooks/useSpaceCategories", () => ({
  useSpaceCategories: () => ({ isRefetching: false, data: [
    { id: "c1", name: "Mercado", type: "expense", icon: "category", color: "#37CAA0", archivedAt: null },
    { id: "c2", name: "Viajes", type: "expense", icon: "category", color: "#37CAA0", archivedAt: new Date() },
  ] }),
}));

beforeEach(() => { jest.clearAllMocks(); mockRole = "owner"; });

function mount() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
        <CategoryManagement />
      </SafeAreaProvider>
    );
  });
  return tree;
}
const pressLabel = (tree: renderer.ReactTestRenderer, label: string) =>
  act(() => tree.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function").props.onPress());

it("usa el tipo elegido al abrir el formulario desde una lista vacía", () => {
  const tree = mount();
  act(() => tree.root.findAllByType(FilterChip).find((chip) => chip.props.label === "Ingresos")!.props.onPress());
  expect(tree.root.findByType(EmptyState).props.title).toBe("No hay categorías de ingreso.");
  act(() => tree.root.findByType(AppButton).props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith("CreateCategory", { spaceId: "s1", type: "income" });
  act(() => tree.unmount());
});

it("archiva o restaura conservando el mismo ID", async () => {
  const tree = mount();
  pressLabel(tree, "Archivar Mercado");
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  expect(mockMutateAsync).toHaveBeenLastCalledWith({ spaceId: "s1", categoryId: "c1", kind: "update", change: { kind: "archive", archived: true } });
  act(() => tree.root.findAllByType(FilterChip).find((chip) => chip.props.label === "Archivadas")!.props.onPress());
  pressLabel(tree, "Restaurar Viajes");
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  expect(mockMutateAsync).toHaveBeenLastCalledWith({ spaceId: "s1", categoryId: "c2", kind: "update", change: { kind: "archive", archived: false } });
  act(() => tree.unmount());
});

it("si el servidor no confirma el archivado, no afirma que falló", async () => {
  mockMutateAsync.mockRejectedValueOnce(new UnconfirmedWriteError(new Promise(() => {})));
  const tree = mount();
  pressLabel(tree, "Archivar Mercado");
  await act(async () => tree.root.findByType(ConfirmDialog).props.onConfirm());
  const notice = tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessibilityLiveRegion === "polite")[0];
  expect(notice.props.children).toContain("No pudimos confirmar");
  act(() => tree.unmount());
});

it("mantiene el listado en modo lectura para un viewer", () => {
  mockRole = "viewer";
  const tree = mount();
  expect(tree.root.findAll((node) => node.props.accessibilityLabel === "Editar Mercado")).toHaveLength(0);
  expect(tree.root.findAllByType(AppButton).some((node) => node.props.title === "Crear categoría")).toBe(false);
  act(() => tree.unmount());
});
