// U-00.1 — baseline visual de una de las "pantallas actuales tal como están
// hoy" (§ del anexo, U-00.1 entrada). Congela el comportamiento presente
// antes de que PR-05 (S-05.5, S-05.6, U-05.2, U-05.3) rediseñe formulario,
// lista y filtros de Movimientos. No es snapshot de imagen: verifica
// estructura y datos mediante react-test-renderer.
//
// S-04.2: categorías migró de Zustand a React Query (useCategories); el
// fixture ya no se siembra con seedStore, se mockea el repositorio y la
// pantalla se monta bajo un QueryClientProvider de prueba.

import React from "react";
import { Animated, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { Transaction } from "@/src/models/Transaction";
import { Category } from "@/src/models/Category";
import Skeleton from "@/src/components/Skeleton";
import Transactions from "./index";
import { getUserTransactions, deleteTransaction } from "@/src/services/transactions";
import { listCategories } from "@/src/data/firebase/repositories/categoriesRepository";

// La pantalla renderiza tres AppComboBox (filtros), que animan fadeAnim
// desde su propio montaje (ver AppComboBox/index.test.tsx). Sin este stub
// síncrono, esos Animated.timing quedan pendientes y disparan ya con el
// entorno de Jest de este archivo desmontado.
let timingSpy: jest.SpyInstance;
// S-02.2/U-02.2 — la pantalla ahora puede montar Skeleton (primera carga),
// que anima con Animated.loop(Animated.sequence([...])). Si solo se
// mockeara `timing` (arriba) para terminar en síncrono, `loop` reiniciaría
// la secuencia de forma síncrona e infinita en cuanto una prueba monte el
// estado de carga — mismo riesgo documentado en Skeleton/index.test.tsx.
let loopSpy: jest.SpyInstance;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  loopSpy = jest.spyOn(Animated, "loop").mockReturnValue({
    start: () => {},
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});

afterAll(() => {
  timingSpy.mockRestore();
  loopSpy.mockRestore();
});

const mockNavigation = createNavigationMock();

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => mockNavigation,
}));

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

// El store (src/store/index.ts) importa transacciones/pagos a nivel de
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
jest.mock("@/src/data/firebase/repositories/categoriesRepository", () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
  createPayment: jest.fn(),
  updatePayment: jest.fn(),
  deletePayment: jest.fn(),
}));
// S-05.8a: el FAB (SpeedFabView, renderizado por esta pantalla) ahora llama
// a useDataVersion(), que lee este repositorio — sin mockear, arrastraría
// src/database (Firebase real) igual que services/transactions arriba.
// null = sin CutoverFlag = v1, el comportamiento que esta pantalla ya
// prueba.
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn().mockResolvedValue(null),
}));

const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedDeleteTransaction = deleteTransaction as jest.Mock;
const mockedListCategories = listCategories as jest.Mock;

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

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  queryClient = createTestQueryClient();
  mockedGetUserTransactions.mockReset();
  mockedDeleteTransaction.mockReset();
  mockedListCategories.mockReset().mockResolvedValue(categories);
});

describe("Transactions", () => {
  it("muestra un skeleton (anexo §7.1: nunca 'sin datos' con la query pendiente) antes de resolver la consulta inicial", async () => {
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

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withQueryClient(<Transactions />, queryClient));
    });

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);

    await act(async () => {
      resolveTransactions([]);
    });
    act(() => tree.unmount());
  });

  it("renderiza las transacciones del store tras cargar", async () => {
    mockedGetUserTransactions.mockResolvedValue(transactions);

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Transactions />, queryClient));
    });

    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Salario");
    act(() => tree.unmount());
  });

  it("muestra el estado vacío cuando no hay transacciones del tipo seleccionado", async () => {
    mockedGetUserTransactions.mockResolvedValue([]);

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Transactions />, queryClient));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Aún no tienes movimientos.");
    act(() => tree.unmount());
  });

  it("muestra un error con reintento (no la lista vacía) cuando la carga falla, y reintentar vuelve a pedir los datos", async () => {
    mockedGetUserTransactions.mockRejectedValue(new Error("boom"));

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Transactions />, queryClient));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(
      "No pudimos cargar la información. Inténtalo de nuevo."
    );
    expect(texts).not.toContain("Aún no tienes movimientos.");

    mockedGetUserTransactions.mockResolvedValueOnce(transactions);
    await act(async () => {
      tree.root.findByProps({ title: "Reintentar" }).props.onPress();
    });

    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(2);
    const textsAfterRetry = tree.root
      .findAllByType(Text)
      .map((t) => t.props.children);
    expect(textsAfterRetry).toContain("Salario");
    act(() => tree.unmount());
  });

  it("muestra el banner de sin conexión (no un error genérico) cuando la carga falla por falta de red", async () => {
    mockedGetUserTransactions.mockRejectedValue(
      new FirebaseError("unavailable", "The service is currently unavailable.")
    );

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Transactions />, queryClient));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain(
      "Sin conexión. Estás viendo la información disponible en este dispositivo."
    );
    expect(texts).not.toContain(
      "No pudimos cargar la información. Inténtalo de nuevo."
    );
    act(() => tree.unmount());
  });
});
