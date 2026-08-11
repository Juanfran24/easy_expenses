// U-00.1 — baseline visual de una de las "pantallas actuales tal como están
// hoy" (§ del anexo, U-00.1 entrada). Congela el comportamiento presente
// antes de que PR-05 (S-05.5, S-05.6, U-05.2, U-05.3) rediseñe formulario,
// lista y filtros de Movimientos. No es snapshot de imagen: verifica
// estructura y datos mediante react-test-renderer.

import React from "react";
import { ActivityIndicator, Animated, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { Transaction } from "@/src/models/Transaction";
import { Category } from "@/src/models/Category";
import Transactions from "./index";
import { getUserTransactions, deleteTransaction } from "@/src/services/transactions";

// La pantalla renderiza tres AppComboBox (filtros), que animan fadeAnim
// desde su propio montaje (ver AppComboBox/index.test.tsx). Sin este stub
// síncrono, esos Animated.timing quedan pendientes y disparan ya con el
// entorno de Jest de este archivo desmontado.
let timingSpy: jest.SpyInstance;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});

afterAll(() => {
  timingSpy.mockRestore();
});

const mockNavigation = createNavigationMock();

jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));

// El store (src/store/index.ts) importa los tres servicios a nivel de
// módulo, aunque esta pantalla solo use el de transacciones. `jest.mock(...)`
// SIN factory igual ejecuta el módulo real una vez para inferir su forma —
// y ese módulo real importa src/database (Firebase + AsyncStorage), que no
// tiene módulo nativo en este entorno. Con factory explícita el archivo
// real nunca se llega a requerir. Jest hoista estas llamadas por encima de
// todos los imports (incluidos los de arriba) sin importar su posición
// textual, así que este orden es solo para que import/first no proteste.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
  deleteTransaction: jest.fn(),
  createTransaction: jest.fn(),
  updateTransaction: jest.fn(),
}));
jest.mock("@/src/services/categories", () => ({
  getUserCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
  createPayment: jest.fn(),
  updatePayment: jest.fn(),
  deletePayment: jest.fn(),
  markAsPaid: jest.fn(),
}));

const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedDeleteTransaction = deleteTransaction as jest.Mock;

const categories: Category[] = [
  { id: "cat-1", name: "Alimentación", type: "Gasto", icon: "restaurant", color: "#000" },
];

// La pestaña seleccionada por defecto es "Ingresos" (TRANSACTION_TABS[0]),
// así que el fixture usado para "se ven en la lista" debe ser un ingreso o
// quedará filtrado por la pestaña, no por un fallo del mock.
const transactions: Transaction[] = [
  {
    id: "tx-1",
    name: "Salario",
    amount: 2500000,
    date: new Date("2026-02-10T00:00:00.000Z"),
    category: "cat-1",
    type: "ingreso",
    paymentMethod: "cash",
  },
];

beforeEach(() => {
  act(() => {
    resetStore();
  });
  mockedGetUserTransactions.mockReset();
  mockedDeleteTransaction.mockReset();
});

describe("Transactions", () => {
  it("muestra un indicador de carga antes de que resuelva la consulta inicial", async () => {
    // Promesa controlada, no una que nunca resuelve: dejar trabajo async
    // pendiente sin resolverlo revienta el entorno de Jest al terminar el
    // archivo (mismo síntoma que los Animated.timing no drenados de
    // AppButton/AppComboBox, pero por una promesa en vez de un timer).
    let resolveTransactions!: (value: Transaction[]) => void;
    mockedGetUserTransactions.mockReturnValue(
      new Promise<Transaction[]>((resolve) => {
        resolveTransactions = resolve;
      })
    );
    seedStore({ categories });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Transactions />);
    });

    expect(tree.root.findByType(ActivityIndicator)).toBeTruthy();

    await act(async () => {
      resolveTransactions([]);
    });
    act(() => tree.unmount());
  });

  it("renderiza las transacciones del store tras cargar", async () => {
    mockedGetUserTransactions.mockResolvedValue(transactions);
    seedStore({ categories });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(<Transactions />);
    });

    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Salario");
    act(() => tree.unmount());
  });

  it("muestra el estado vacío cuando no hay transacciones del tipo seleccionado", async () => {
    mockedGetUserTransactions.mockResolvedValue([]);
    seedStore({ categories });

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(<Transactions />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No hay transacciones disponibles.");
    act(() => tree.unmount());
  });
});
