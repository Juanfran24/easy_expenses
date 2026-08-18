// S-02.1 — reproduce un bug real de `reset()` (src/store/index.ts): al hacer
// `set(initialState)`, el merge superficial de Zustand sobreescribe también
// las acciones (`loadTransactions`, `loadPayments`, ...) con los stubs
// vacíos declarados en `initialState`, no solo los datos. Tras el primer
// logout, esas acciones quedan rotas para siempre: un login posterior nunca
// vuelve a pedir datos a Firestore hasta reiniciar la app.
//
// S-02.2 — antes, un fallo de `getUserTransactions`/`getUserPayments` solo
// se registraba con `console.error` y el estado quedaba en lo que fuera que
// tuviera antes (típicamente `[]`): la UI no tenía forma de distinguir "sin
// registros" de "error de red". Estas pruebas cubren los campos
// `xLoading`/`xError` nuevos, por módulo.
//
// S-04.2 — categorías salió del store (ahora vive en
// features/categories/hooks/useCategories vía React Query); estas pruebas
// ya no cubren `categories`/`loadCategories`/`setCategories`.

import { FirebaseError } from "firebase/app";
import { useStore } from "./index";
import { getUserTransactions } from "../services/transactions";
import { getUserPayments } from "../services/payments";

// Jest hoista jest.mock(...) por encima de todos los imports (incluidos los
// de arriba) sin importar su posición textual, así que este orden es solo
// para que import/first no proteste (mismo patrón que
// src/screens/Transactions/index.test.tsx).
jest.mock("../services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("../services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedGetUserPayments = getUserPayments as jest.Mock;

beforeEach(() => {
  useStore.getState().reset();
  mockedGetUserTransactions.mockReset().mockResolvedValue([]);
  mockedGetUserPayments.mockReset().mockResolvedValue([]);
});

describe("reset() del store (bug: rompe las acciones de carga)", () => {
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

  it("deja setTransactionList/setPayments funcionales tras reset", () => {
    useStore.getState().reset();

    useStore.getState().setTransactionList([{ id: "t1" } as never]);
    useStore.getState().setPayments([{ id: "p1" } as never]);

    expect(useStore.getState().transactions).toEqual([{ id: "t1" }]);
    expect(useStore.getState().payments).toEqual([{ id: "p1" }]);
  });
});

describe("loading/error por módulo (S-02.2)", () => {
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
    mockedGetUserTransactions.mockRejectedValueOnce(new Error("boom"));
    await useStore.getState().loadTransactions();
    expect(useStore.getState().transactionsError).not.toBeNull();

    mockedGetUserTransactions.mockResolvedValueOnce([]);
    await useStore.getState().loadTransactions();
    expect(useStore.getState().transactionsError).toBeNull();
  });

  it("reset() vuelve loading/error a su estado inicial en los dos módulos", () => {
    useStore.setState({
      transactionsLoading: true,
      transactionsError: { message: "x", offline: false },
      paymentsLoading: true,
    });

    useStore.getState().reset();

    const state = useStore.getState();
    expect(state.transactionsLoading).toBe(false);
    expect(state.paymentsLoading).toBe(false);
    expect(state.transactionsError).toBeNull();
    expect(state.paymentsError).toBeNull();
  });
});

describe("activeSpaceId (S-04.3)", () => {
  it("arranca en null y setActiveSpaceId lo actualiza", () => {
    expect(useStore.getState().activeSpaceId).toBeNull();

    useStore.getState().setActiveSpaceId("space-1");

    expect(useStore.getState().activeSpaceId).toBe("space-1");
  });

  it("reset() vuelve a null, para que no se filtre el espacio de un usuario al siguiente login", () => {
    useStore.getState().setActiveSpaceId("space-1");

    useStore.getState().reset();

    expect(useStore.getState().activeSpaceId).toBeNull();
  });
});

describe("periodKey (S-10.1)", () => {
  it("arranca en null y setPeriodKey lo actualiza", () => {
    expect(useStore.getState().periodKey).toBeNull();

    useStore.getState().setPeriodKey("2026-07");

    expect(useStore.getState().periodKey).toBe("2026-07");
  });

  it("reset() vuelve a null", () => {
    useStore.getState().setPeriodKey("2026-07");

    useStore.getState().reset();

    expect(useStore.getState().periodKey).toBeNull();
  });
});
