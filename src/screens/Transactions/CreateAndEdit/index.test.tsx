// S-02.4: verifica que el formulario de transacciones ya no ofrece una
// categoría archivada al crear un movimiento nuevo (plan §9.1: "una cuenta
// o categoría archivada se puede leer en históricos, pero no seleccionar en
// registros nuevos"), y que al editar un movimiento existente conserva su
// categoría archivada en la lista para no dejar el campo en blanco.
//
// S-04.2: categorías migró de Zustand a React Query (useCategories); el
// fixture ya no se siembra con seedStore, se mockea el repositorio y la
// pantalla se monta bajo un QueryClientProvider de prueba.

import React from "react";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { Category } from "@/src/models/Category";
import { serializeTransaction, Transaction } from "@/src/models/Transaction";
import AppSelect from "@/src/components/Inputs/AppSelect";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { listCategories } from "@/src/data/firebase/repositories/categoriesRepository";
import CreateAndEditTransactions from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

let mockRouteParams: {
  type: "ingreso" | "gasto";
  isEditing?: boolean;
  transaction?: ReturnType<typeof serializeTransaction>;
} = { type: "gasto" };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
  createTransaction: jest.fn(),
  updateTransaction: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/categoriesRepository", () => ({
  listCategories: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListCategories = listCategories as jest.Mock;

const categories: Category[] = [
  { id: "cat-active", name: "Transporte", type: "Gasto", icon: "car", color: "#000" },
  {
    id: "cat-archived",
    name: "Suscripciones",
    type: "Gasto",
    icon: "movie",
    color: "#000",
    archivedAt: new Date("2026-01-01"),
  },
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  queryClient = createTestQueryClient();
  mockedListCategories.mockReset().mockResolvedValue(categories);
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<CreateAndEditTransactions />, queryClient));
  });
  return tree;
};

const getCategorySelect = (tree: ReturnType<typeof renderer.create>) =>
  tree.root
    .findAllByType(AppSelect)
    .find((s) => s.props.label === "Categoría")!;

describe("CreateAndEditTransactions — categorías archivadas (S-02.4)", () => {
  it("no ofrece una categoría archivada al crear un movimiento nuevo", async () => {
    mockRouteParams = { type: "gasto" };

    const tree = await renderScreen();

    const values = getCategorySelect(tree).props.items.map(
      (i: { value: string }) => i.value
    );
    expect(values).toContain("cat-active");
    expect(values).not.toContain("cat-archived");
    act(() => tree.unmount());
  });

  it("conserva la categoría archivada al editar el movimiento que ya la usa", async () => {
    const editingTransaction: Transaction = {
      id: "tx-1",
      name: "Netflix",
      amount: 40000,
      date: new Date("2026-02-01T00:00:00.000Z"),
      category: "cat-archived",
      type: "gasto",
      paymentMethod: "cash",
    };
    mockRouteParams = {
      type: "gasto",
      isEditing: true,
      transaction: serializeTransaction(editingTransaction),
    };

    const tree = await renderScreen();

    const values = getCategorySelect(tree).props.items.map(
      (i: { value: string }) => i.value
    );
    expect(values).toContain("cat-archived");
    act(() => tree.unmount());
  });
});

describe("CreateAndEditTransactions — etiqueta de tipo contextual (S-02.5, plan §6.3)", () => {
  it("dice 'Tipo de gasto' en el formulario de gasto, no 'Tipo de ingreso'", async () => {
    mockRouteParams = { type: "gasto" };

    const tree = await renderScreen();

    const typeRadio = tree.root
      .findAllByType(AppRadio)
      .find((r) => r.props.label.startsWith("Tipo de"))!;
    expect(typeRadio.props.label).toBe("Tipo de gasto");
    act(() => tree.unmount());
  });

  it("sigue diciendo 'Tipo de ingreso' en el formulario de ingreso", async () => {
    mockRouteParams = { type: "ingreso" };

    const tree = await renderScreen();

    const typeRadio = tree.root
      .findAllByType(AppRadio)
      .find((r) => r.props.label.startsWith("Tipo de"))!;
    expect(typeRadio.props.label).toBe("Tipo de ingreso");
    act(() => tree.unmount());
  });
});
