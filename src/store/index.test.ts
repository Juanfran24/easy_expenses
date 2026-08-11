// S-02.1 — reproduce un bug real de `reset()` (src/store/index.ts): al hacer
// `set(initialState)`, el merge superficial de Zustand sobreescribe también
// las acciones (`loadCategories`, `loadTransactions`, `loadPayments`, ...)
// con los stubs vacíos declarados en `initialState`, no solo los datos. Tras
// el primer logout, esas acciones quedan rotas para siempre: un login
// posterior nunca vuelve a pedir datos a Firestore hasta reiniciar la app.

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
