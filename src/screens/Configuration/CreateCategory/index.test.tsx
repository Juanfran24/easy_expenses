import React from "react";
import renderer, { act } from "react-test-renderer";
import { Pressable, Text } from "react-native";
import { FirebaseError } from "firebase/app";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton } from "@/src/components/AppButton";
import { FilterChip } from "@/src/components/FilterChip";
import { TextField } from "@/src/components/TextField";
import { createSpaceCategory, listSpaceCategories, updateSpaceCategory } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import type { SpaceCategory } from "@/src/models/SpaceCategory";
import type { RootStackParamList } from "@/src/navigation";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { seedStore } from "@/src/test/storeTestHelpers";
import CreateCategory from "./index";

const mockNavigation = { goBack: jest.fn(), isFocused: () => true };
let mockParams: RootStackParamList["CreateCategory"];
let mockRole: "owner" | "viewer";
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useRoute: () => ({ params: mockParams }), usePreventRemove: jest.fn() }));
jest.mock("@/src/utils", () => ({ ...jest.requireActual("@/src/utils"), Navigation: () => mockNavigation }));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: { role: mockRole, space: { id: "s1" } } }) }));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({ listSpaceCategories: jest.fn(), createSpaceCategory: jest.fn(), updateSpaceCategory: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const category: SpaceCategory = { id: "c1", name: "Mercado", type: "expense", icon: "category", color: "#37CAA0", createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2 };
let client: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = "owner";
  mockParams = { spaceId: "s1", type: "expense", lockType: true };
  seedStore({ activeSpaceId: "s1" });
  client = createTestQueryClient();
  client.setQueryData(queryKeys.spaceCategories("s1"), [category]);
  (listSpaceCategories as jest.Mock).mockResolvedValue([category]);
});
afterEach(() => client.clear());

async function mount() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
        {withQueryClient(<CreateCategory />, client)}
      </SafeAreaProvider>
    );
  });
  return tree;
}

const nameInput = (tree: renderer.ReactTestRenderer) => tree.root.findByType(TextField);
const submit = (tree: renderer.ReactTestRenderer) => act(async () => { await tree.root.findByType(AppButton).props.onPress(); });
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;
const appearanceOption = (tree: renderer.ReactTestRenderer, label: string) =>
  tree.root.findAllByType(PressableType).find((option) => option.props.accessibilityRole === "radio" && option.props.accessibilityLabel === label)!;

it("crea en el espacio activo, actualiza su caché y vuelve al flujo", async () => {
  const created = { ...category, id: "c2", name: "Transporte", icon: "local-gas-station", color: "#FACC15" };
  (createSpaceCategory as jest.Mock).mockImplementation(async () => {
    (listSpaceCategories as jest.Mock).mockResolvedValue([category, created]);
    return created;
  });
  const tree = await mount();
  expect(tree.root.findAllByType(FilterChip)).toHaveLength(0);
  act(() => nameInput(tree).props.onChangeText(" Transporte "));
  act(() => {
    appearanceOption(tree, "Combustible").props.onPress();
    appearanceOption(tree, "Dorado").props.onPress();
  });
  expect(appearanceOption(tree, "Combustible").props.accessibilityState.checked).toBe(true);
  expect(appearanceOption(tree, "Dorado").props.accessibilityState.checked).toBe(true);
  expect(appearanceOption(tree, "General").props.accessibilityState.checked).toBe(false);
  expect(appearanceOption(tree, "Menta").props.accessibilityState.checked).toBe(false);
  await submit(tree);
  expect(createSpaceCategory).toHaveBeenCalledWith("s1", "u1", { name: "Transporte", type: "expense", icon: "local-gas-station", color: "#FACC15", attempt: expect.anything() });
  expect(client.getQueryData(queryKeys.spaceCategories("s1"))).toEqual([category, created]);
  expect(client.getQueryData(queryKeys.spaceCategories("s2"))).toBeUndefined();
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("rechaza un nombre duplicado del mismo tipo sin escribir", async () => {
  const tree = await mount();
  act(() => nameInput(tree).props.onChangeText(" MERCADO "));
  await submit(tree);
  expect(nameInput(tree).props.errorText).toContain("Ya existe");
  expect(createSpaceCategory).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("evita doble envío y conserva el formulario si falla el guardado", async () => {
  let reject!: (error: Error) => void;
  (createSpaceCategory as jest.Mock).mockImplementationOnce(() => new Promise((_resolve, rejectWrite) => { reject = rejectWrite; }));
  const tree = await mount();
  act(() => nameInput(tree).props.onChangeText("Transporte"));
  await act(async () => {
    const onPress = tree.root.findByType(AppButton).props.onPress;
    void onPress();
    void onPress();
  });
  expect(createSpaceCategory).toHaveBeenCalledTimes(1);
  await act(async () => reject(new Error("Sin conexión")));
  expect(nameInput(tree).props.value).toBe("Transporte");
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("un guardado sin confirmar lo avisa y se reintenta sobre la misma categoría", async () => {
  mockParams = { spaceId: "s1", type: "expense" };
  const error = new UnconfirmedWriteError(new Promise(() => {}));
  (createSpaceCategory as jest.Mock).mockImplementationOnce(async (_spaceId, _uid, { attempt }) => {
    attempt.id = "c2";
    throw error;
  });
  const tree = await mount();
  act(() => nameInput(tree).props.onChangeText("Transporte"));
  await submit(tree);
  expect(tree.root.findAllByType(Text).map(({ props }) => props.children)).toContain(error.message);
  // El tipo no se puede cambiar en una categoría que quizá ya exista.
  expect(tree.root.findAllByType(FilterChip)).toHaveLength(0);

  // Llegó tarde: verla en la lista no la convierte en un nombre repetido.
  act(() => { client.setQueryData(queryKeys.spaceCategories("s1"), [category, { ...category, id: "c2", name: "Transporte" }]); });
  (createSpaceCategory as jest.Mock).mockResolvedValue({ ...category, id: "c2", name: "Transporte" });
  await submit(tree);
  const [[, , first], [, , retry]] = (createSpaceCategory as jest.Mock).mock.calls;
  expect(retry.attempt).toBe(first.attempt);
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("sin red y sin categorías cargadas dice que falta conexión", async () => {
  client.removeQueries();
  (listSpaceCategories as jest.Mock).mockRejectedValue(new FirebaseError("unavailable", "offline"));
  const tree = await mount();
  expect(tree.root.findAllByType(Text).map(({ props }) => props.children)).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
  act(() => tree.unmount());
});

it("edita sin incluir el tipo ni reemplazar un ícono o color fuera del catálogo", async () => {
  mockParams = { spaceId: "s1", type: "expense", categoryId: "c1" };
  const existing = { ...category, icon: "directions-bike", color: "#DDAACC" };
  client.setQueryData(queryKeys.spaceCategories("s1"), [existing]);
  (listSpaceCategories as jest.Mock).mockResolvedValue([existing]);
  (updateSpaceCategory as jest.Mock).mockResolvedValue({ name: "Compras" });
  const tree = await mount();
  act(() => nameInput(tree).props.onChangeText("Compras"));
  await submit(tree);
  expect(updateSpaceCategory).toHaveBeenCalledWith("s1", "c1", { kind: "edit", details: { name: "Compras", icon: existing.icon, color: existing.color } });
  act(() => tree.unmount());
});

it("no ofrece escritura a un lector", async () => {
  mockRole = "viewer";
  const tree = await mount();
  expect(tree.root.findAllByType(TextField)).toHaveLength(0);
  expect(createSpaceCategory).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
