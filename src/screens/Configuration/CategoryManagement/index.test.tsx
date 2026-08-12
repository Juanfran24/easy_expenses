// S-02.4: antes de esta sesión no existía forma de listar, editar ni
// archivar una categoría — solo se podían crear. Cubre el listado por tipo,
// las etiquetas de estado (predeterminada/archivada/en uso) y que archivar
// llama al servicio con `archivedAt`, nunca a un borrado real (anexo §8.8:
// "si una categoría está referenciada, archivar en lugar de borrar").
//
// S-04.2: categorías migró de Zustand a React Query (useCategories/
// useUpdateCategory); el fixture ya no se siembra con seedStore, se mockea
// `listCategories` del repositorio y la pantalla se monta bajo un
// QueryClientProvider de prueba.

import React from "react";
import { Alert, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { Category } from "@/src/models/Category";
import { Transaction } from "@/src/models/Transaction";
import { listCategories, updateCategory } from "@/src/data/firebase/repositories/categoriesRepository";
import CategoryManagement from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

// Mismo motivo que en CreateCategory/index.test.tsx: el store importa los
// servicios de transacciones/pagos a nivel de módulo, así que hay que
// mockearlos para que no se cargue src/database (AsyncStorage no tiene
// módulo nativo aquí). Categorías ya no pasa por el store ni por
// services/categories (retirado en S-04.2): se mockea el repositorio.
jest.mock("@/src/data/firebase/repositories/categoriesRepository", () => ({
  listCategories: jest.fn(),
  updateCategory: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListCategories = listCategories as jest.Mock;
const mockedUpdateCategory = updateCategory as jest.Mock;

const categories: Category[] = [
  { id: "default-Ingreso-Salario", name: "Salario", type: "Ingreso", icon: "work", color: "#37CAA0" },
  { id: "cat-freelance", name: "Freelance", type: "Ingreso", icon: "work", color: "#7667F9" },
  {
    id: "cat-archived",
    name: "Bonos",
    type: "Ingreso",
    icon: "work",
    color: "#FDA23B",
    archivedAt: new Date("2026-01-01"),
  },
];

const transactions: Transaction[] = [
  {
    id: "tx-1",
    name: "Pago",
    amount: 1000,
    date: new Date(),
    category: "cat-freelance",
    type: "ingreso",
    paymentMethod: "cash",
  },
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  seedStore({ transactions, payments: [] });
  queryClient = createTestQueryClient();
  mockedListCategories.mockReset().mockResolvedValue(categories);
  mockedUpdateCategory.mockReset();
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<CategoryManagement />, queryClient));
  });
  return tree;
};

describe("CategoryManagement", () => {
  it("lista las categorías del tipo seleccionado con sus etiquetas de estado", async () => {
    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Salario");
    expect(texts).toContain("Freelance");
    expect(texts).toContain("Bonos");
    expect(texts).toContain("Predeterminada");
    expect(texts).toContain("Archivada");
    expect(texts).toContain("En uso");
    act(() => tree.unmount());
  });

  it("navega a editar una categoría no predeterminada", async () => {
    const tree = await renderScreen();

    const row = tree.root
      .findAllByProps({ disabled: false })
      .find((instance) =>
        instance.findAllByType(Text).some((t) => t.props.children === "Freelance")
      )!;

    act(() => {
      row.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      "CreateCategory",
      expect.objectContaining({ category: expect.objectContaining({ id: "cat-freelance" }) })
    );
    act(() => tree.unmount());
  });

  it("archivar llama a updateCategory con archivedAt, no a un borrado", async () => {
    mockedUpdateCategory.mockResolvedValue({
      id: "cat-freelance",
      archivedAt: new Date(),
    });
    let confirmHandler: (() => void) | undefined;
    jest.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    const tree = await renderScreen();

    const archiveButton = tree.root.findByProps({
      accessibilityLabel: "Archivar categoría",
    });
    act(() => {
      archiveButton.props.onPress();
    });

    await act(async () => {
      confirmHandler?.();
    });

    expect(mockedUpdateCategory).toHaveBeenCalledWith(
      "cat-freelance",
      expect.objectContaining({ archivedAt: expect.any(Date) })
    );
    act(() => tree.unmount());
  });

  it("una categoría predeterminada no tiene botón de archivar ni se puede tocar para editar", async () => {
    const tree = await renderScreen();

    // { deep: false }: TouchableOpacity reenvía accessibilityLabel a su
    // Animated.View interno, así que una búsqueda profunda cuenta el mismo
    // botón lógico varias veces (una por capa). No profundizar una vez
    // encontrado el primer nodo que matchea es lo que da el conteo real de
    // botones en pantalla.
    expect(
      tree.root.findAllByProps(
        { accessibilityLabel: "Archivar categoría" },
        { deep: false }
      )
    ).toHaveLength(1); // solo "Freelance"; "Salario" es predeterminada y "Bonos" está archivada (su botón dice "Restaurar")
    expect(
      tree.root.findAllByProps(
        { accessibilityLabel: "Restaurar categoría" },
        { deep: false }
      )
    ).toHaveLength(1);
    act(() => tree.unmount());
  });
});
