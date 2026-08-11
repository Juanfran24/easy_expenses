// S-02.1 — reproduce un bug real de `reset()` (src/store/index.ts): al hacer
// `set(initialState)`, el merge superficial de Zustand sobreescribe también
// las acciones (`loadCategories`, `loadTransactions`, `loadPayments`, ...)
// con los stubs vacíos declarados en `initialState`, no solo los datos. Tras
// el primer logout, esas acciones quedan rotas para siempre: un login
// posterior nunca vuelve a pedir datos a Firestore hasta reiniciar la app.
//
// S-02.2 — antes, un fallo de `getUserCategories`/`getUserTransactions`/
// `getUserPayments` solo se registraba con `console.error` y el estado
// quedaba en lo que fuera que tuviera antes (típicamente `[]`): la UI no
// tenía forma de distinguir "sin registros" de "error de red". Estas
// pruebas cubren los campos `xLoading`/`xError` nuevos, por módulo.

import { FirebaseError } from "firebase/app";
import { useStore } from "./index";
import { getUserCategories } from "../services/categories";
import { getUserTransactions } from "../services/transactions";
import { getUserPayments } from "../services/payments";

// Jest hoista jest.mock(...) por encima de todos los imports (incluidos los
// de arriba) sin importar su posición textual, así que este orden es solo
// para que import/first no proteste (mismo patrón que
// src/screens/Transactions/index.test.tsx).
jest.mock("../services/categories", () => ({
  getUserCategories: jest.fn(),
}));
jest.mock("../services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("../services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedGetUserCategories = getUserCategories as jest.Mock;
const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedGetUserPayments = getUserPayments as jest.Mock;

beforeEach(() => {
  useStore.getState().reset();
  mockedGetUserCategories.mockReset().mockResolvedValue([]);
  mockedGetUserTransactions.mockReset().mockResolvedValue([]);
  mockedGetUserPayments.mockReset().mockResolvedValue([]);
});

describe("reset() del store (bug: rompe las acciones de carga)", () => {
  it("limpia los datos pero deja loadCategories funcional", async () => {
    useStore.setState({ categories: [{ id: "c1" } as never] });

    useStore.getState().reset();

    expect(useStore.getState().categories).toEqual([]);

    await useStore.getState().loadCategories();
    expect(mockedGetUserCategories).toHaveBeenCalledTimes(1);
  });

  it("limpia los datos pero deja loadTransactions funcional", async () => {
    useStore.setState({ transactions: [{ id: "t1" } as never] });

    useStore.getState().reset();

    expect(useStore.getState().transactions).toEqual([]);

    await useStore.getState().loadTransactions();
    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
  });

  it("limpia los datos pero deja loadPayments funcional", async () => {
    useStore.setState({ payments: [{ id: "p1" } as never] });

    useStore.getState().reset();

    expect(useStore.getState().payments).toEqual([]);

    await useStore.getState().loadPayments();
    expect(mockedGetUserPayments).toHaveBeenCalledTimes(1);
  });

  it("deja setCategories/setTransactionList/setPayments funcionales tras reset", () => {
    useStore.getState().reset();

    useStore.getState().setCategories([{ id: "c1" } as never]);
    useStore.getState().setTransactionList([{ id: "t1" } as never]);
    useStore.getState().setPayments([{ id: "p1" } as never]);

    expect(useStore.getState().categories).toEqual([{ id: "c1" }]);
    expect(useStore.getState().transactions).toEqual([{ id: "t1" }]);
    expect(useStore.getState().payments).toEqual([{ id: "p1" }]);
  });
});

describe("loading/error por módulo (S-02.2)", () => {
  it("loadCategories: true durante la carga, false y sin error al resolver", async () => {
    let resolveFn!: (value: never[]) => void;
    mockedGetUserCategories.mockReturnValue(
      new Promise((resolve) => {
        resolveFn = resolve;
      })
    );

    const pending = useStore.getState().loadCategories();
    expect(useStore.getState().categoriesLoading).toBe(true);
    expect(useStore.getState().categoriesError).toBeNull();

    resolveFn([]);
    await pending;

    expect(useStore.getState().categoriesLoading).toBe(false);
    expect(useStore.getState().categoriesError).toBeNull();
  });

  it("loadTransactions: expone un error entendible en vez de silenciarlo con console.error", async () => {
    mockedGetUserTransactions.mockRejectedValue(
      new FirebaseError("permission-denied", "Missing or insufficient permissions.")
    );

    await useStore.getState().loadTransactions();

    expect(useStore.getState().transactionsLoading).toBe(false);
    expect(useStore.getState().transactionsError).toEqual({
      message: "No pudimos cargar la información. Inténtalo de nuevo.",
      offline: false,
    });
    // El estado previo no se pierde: sigue siendo lo que ya había en el store.
    expect(useStore.getState().transactions).toEqual([]);
  });

  it("loadPayments: clasifica un error de red como offline, no como error genérico", async () => {
    mockedGetUserPayments.mockRejectedValue(
      new FirebaseError("unavailable", "The service is currently unavailable.")
    );

    await useStore.getState().loadPayments();

    expect(useStore.getState().paymentsError).toEqual({
      message:
        "Sin conexión. Estás viendo la información disponible en este dispositivo.",
      offline: true,
    });
  });

  it("una carga exitosa limpia el error de un intento anterior", async () => {
    mockedGetUserCategories.mockRejectedValueOnce(new Error("boom"));
    await useStore.getState().loadCategories();
    expect(useStore.getState().categoriesError).not.toBeNull();

    mockedGetUserCategories.mockResolvedValueOnce([]);
    await useStore.getState().loadCategories();
    expect(useStore.getState().categoriesError).toBeNull();
  });

  it("reset() vuelve loading/error a su estado inicial en los tres módulos", () => {
    useStore.setState({
      categoriesLoading: true,
      transactionsError: { message: "x", offline: false },
      paymentsLoading: true,
    });

    useStore.getState().reset();

    const state = useStore.getState();
    expect(state.categoriesLoading).toBe(false);
    expect(state.transactionsLoading).toBe(false);
    expect(state.paymentsLoading).toBe(false);
    expect(state.categoriesError).toBeNull();
    expect(state.transactionsError).toBeNull();
    expect(state.paymentsError).toBeNull();
  });
});
