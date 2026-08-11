// S-02.1 — reproduce dos bugs reales de este provider:
//
// 1) El efecto que registra `onAuthStateChanged` dependía de `user`. Como el
//    propio callback llama `setUser`, cada login/logout disparaba una
//    re-ejecución del efecto que registraba OTRO listener sin desuscribir el
//    anterior — suscripciones acumuladas por cada cambio de sesión.
// 2) El efecto nunca devolvía la función `unsubscribe` que entrega Firebase,
//    así que desmontar el provider (cambio de pantalla raíz, hot reload)
//    dejaba el listener activo indefinidamente.

import React from "react";
import renderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { onAuthStateChanged, User } from "firebase/auth";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./useAuth";
import { getUserCategories } from "../../services/categories";
import { getUserTransactions } from "../../services/transactions";
import { getUserPayments } from "../../services/payments";

jest.mock("../../database", () => ({ auth: {} }));
jest.mock("../../services/categories", () => ({
  getUserCategories: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../services/transactions", () => ({
  getUserTransactions: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../services/payments", () => ({
  getUserPayments: jest.fn().mockResolvedValue([]),
}));
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  fetchSignInMethodsForEmail: jest.fn(),
  sendEmailVerification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  updatePassword: jest.fn(),
}));

const mockedOnAuthStateChanged = onAuthStateChanged as jest.Mock;
const mockedGetUserCategories = getUserCategories as jest.Mock;
const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedGetUserPayments = getUserPayments as jest.Mock;

const makeUser = (overrides: Partial<User> = {}): User =>
  ({ uid: "u1", email: "a@a.com", emailVerified: true, ...overrides } as User);

// Consumidor mínimo para leer isLoading/user desde fuera sin renderizar toda
// la app: expone el estado como texto plano, legible con findAllByType(Text).
const Probe = () => {
  const { isLoading, user } = useAuth();
  return <Text>{`loading:${isLoading} user:${user?.uid ?? "null"}`}</Text>;
};

beforeEach(() => {
  mockedOnAuthStateChanged.mockReset();
  mockedGetUserCategories.mockReset().mockResolvedValue([]);
  mockedGetUserTransactions.mockReset().mockResolvedValue([]);
  mockedGetUserPayments.mockReset().mockResolvedValue([]);
});

describe("AuthProvider — ciclo de vida de la suscripción de auth", () => {
  it("se suscribe una sola vez a onAuthStateChanged, incluso cuando el usuario cambia", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
    });

    expect(mockedOnAuthStateChanged).toHaveBeenCalledTimes(1);

    // El callback llama setUser(user), lo que antes disparaba una
    // re-ejecución del efecto (dependía de `user`) y otra suscripción.
    await act(async () => {
      authCallback(makeUser());
    });

    // Y un segundo cambio de sesión (logout) tampoco debe volver a suscribir.
    await act(async () => {
      authCallback(null);
    });

    expect(mockedOnAuthStateChanged).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("desuscribe el listener de auth al desmontar el provider", () => {
    const unsubscribeSpy = jest.fn();
    mockedOnAuthStateChanged.mockImplementation(() => unsubscribeSpy);

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
    });

    expect(unsubscribeSpy).not.toHaveBeenCalled();

    act(() => tree.unmount());

    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
  });
});

describe("AuthProvider — bootstrap de datos (S-02.2)", () => {
  it("carga categorías, transacciones y pagos en paralelo, no en secuencia", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });

    // Promesas controladas: si el bootstrap fuera secuencial (await uno
    // tras otro, como antes de esta sesión), transacciones y pagos ni
    // siquiera se habrían pedido todavía mientras categorías sigue
    // pendiente.
    let resolveCategories!: (value: never[]) => void;
    let resolveTransactions!: (value: never[]) => void;
    let resolvePayments!: (value: never[]) => void;
    mockedGetUserCategories.mockReturnValue(
      new Promise((resolve) => {
        resolveCategories = resolve;
      })
    );
    mockedGetUserTransactions.mockReturnValue(
      new Promise((resolve) => {
        resolveTransactions = resolve;
      })
    );
    mockedGetUserPayments.mockReturnValue(
      new Promise((resolve) => {
        resolvePayments = resolve;
      })
    );

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
    });

    await act(async () => {
      authCallback(makeUser());
    });

    expect(mockedGetUserCategories).toHaveBeenCalledTimes(1);
    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
    expect(mockedGetUserPayments).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCategories([]);
      resolveTransactions([]);
      resolvePayments([]);
    });

    act(() => tree.unmount());
  });
});
