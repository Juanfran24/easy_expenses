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
import { useGoogleAuth } from "../../hooks/useGoogleAuth";
import { getUserTransactions } from "../../services/transactions";
import { getUserPayments } from "../../services/payments";
import { ensurePersonalSpace } from "../../data/firebase/repositories/spacesRepository";
import { ensureUnassignedAccount } from "../../data/firebase/repositories/accountsRepository";
import { ensureCutoverFlag } from "../../data/firebase/repositories/cutoverFlagsRepository";
import { materializeSpaceRecurrences } from "../../features/recurrence/materializeSpaceRecurrences";
import { reconcileSpaceBillNotifications } from "../../features/notifications/reconcileSpaceBillNotifications";
import { queryClient } from "../../data/react-query/queryClient";
import { useStore } from "../../store";

jest.mock("../../database", () => ({ auth: {} }));
// S-INS.2: el hook real llama a GoogleSignin.configure()/signIn(), que
// dependen del módulo nativo de Google Play Services — no disponible bajo
// Jest y ajeno a estas pruebas de ciclo de vida de sesión. Se mockea el
// hook completo para no arrastrar esa dependencia. La prueba dedicada de
// handleGoogleLogin (más abajo) sobrescribe este mock por caso cuando
// necesita comportamiento distinto.
jest.mock("../../hooks/useGoogleAuth", () => ({
  useGoogleAuth: jest.fn(() => ({
    handleGoogleAuth: jest.fn(),
    userCredential: null,
    error: null,
    request: null,
  })),
}));
jest.mock("../../services/transactions", () => ({
  getUserTransactions: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../services/payments", () => ({
  getUserPayments: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../data/firebase/repositories/spacesRepository", () => ({
  ensurePersonalSpace: jest.fn().mockResolvedValue("space-1"),
}));
jest.mock("../../data/firebase/repositories/accountsRepository", () => ({
  ensureUnassignedAccount: jest.fn().mockResolvedValue("unassigned"),
}));
jest.mock("../../data/firebase/repositories/cutoverFlagsRepository", () => ({
  ensureCutoverFlag: jest.fn().mockResolvedValue({ uid: "u1", schemaVersion: 2 }),
}));
// S-07.1 (plan §8.4): "materializa... al abrir la app", encadenado tras
// ensureUnassignedAccount/setActiveSpaceId — mockeado aquí para que estas
// pruebas de ciclo de vida de sesión no arrastren Firestore real.
jest.mock("../../features/recurrence/materializeSpaceRecurrences", () => ({
  materializeSpaceRecurrences: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../features/notifications/reconcileSpaceBillNotifications", () => ({
  reconcileSpaceBillNotifications: jest.fn().mockResolvedValue(undefined),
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
}));

const mockedOnAuthStateChanged = onAuthStateChanged as jest.Mock;
const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedGetUserPayments = getUserPayments as jest.Mock;
const mockedEnsurePersonalSpace = ensurePersonalSpace as jest.Mock;
const mockedEnsureUnassignedAccount = ensureUnassignedAccount as jest.Mock;
const mockedEnsureCutoverFlag = ensureCutoverFlag as jest.Mock;
const mockedMaterializeSpaceRecurrences = materializeSpaceRecurrences as jest.Mock;
const mockedReconcileSpaceBillNotifications = reconcileSpaceBillNotifications as jest.Mock;
const mockedUseGoogleAuth = useGoogleAuth as jest.Mock;

const makeUser = (overrides: Partial<User> = {}): User =>
  ({ uid: "u1", email: "a@a.com", emailVerified: true, ...overrides } as User);

// Consumidor mínimo para leer isLoading/user desde fuera sin renderizar toda
// la app: expone el estado como texto plano, legible con findAllByType(Text).
const Probe = () => {
  const { isLoading, user } = useAuth();
  return <Text>{`loading:${isLoading} user:${user?.uid ?? "null"}`}</Text>;
};

// Como el Probe de arriba, pero también expone handleGoogleLogin/error para
// las pruebas de wiring de Google (más abajo).
const GoogleProbe = () => {
  const { handleGoogleLogin, error } = useAuth();
  return (
    <>
      <Text onPress={() => handleGoogleLogin()}>google-login-trigger</Text>
      <Text>{`error:${error ?? "null"}`}</Text>
    </>
  );
};

beforeEach(() => {
  mockedOnAuthStateChanged.mockReset();
  mockedGetUserTransactions.mockReset().mockResolvedValue([]);
  mockedGetUserPayments.mockReset().mockResolvedValue([]);
  mockedEnsurePersonalSpace.mockReset().mockResolvedValue("space-1");
  mockedEnsureUnassignedAccount.mockReset().mockResolvedValue("unassigned");
  mockedEnsureCutoverFlag.mockReset().mockResolvedValue({ uid: "u1", schemaVersion: 2 });
  mockedMaterializeSpaceRecurrences.mockReset().mockResolvedValue(undefined);
  mockedReconcileSpaceBillNotifications.mockReset().mockResolvedValue(undefined);
  useStore.getState().reset();
  mockedUseGoogleAuth.mockReset().mockReturnValue({
    handleGoogleAuth: jest.fn(),
    userCredential: null,
    error: null,
    request: null,
  });
  mockedOnAuthStateChanged.mockImplementation(() => jest.fn());
});

// Este archivo importa el `queryClient` singleton de producción (no uno
// aislado por test, a propósito: el test de abajo verifica que ES ese
// singleton el que se limpia). `clear()` cancela también el temporizador de
// recolección (`gcTime`, 5 min por defecto) de cualquier entrada que haya
// quedado en cache — sin este afterEach, un test que deje datos en cache
// (p. ej. si una aserción falla antes de llegar al `queryClient.clear()`
// del propio flujo de logout) deja un timer real pendiente que impide a
// Jest cerrar el worker con limpieza.
afterEach(() => {
  queryClient.clear();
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
  it("carga transacciones y pagos en paralelo, no en secuencia", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });

    // Promesas controladas: si el bootstrap fuera secuencial (await uno
    // tras otro, como antes de esta sesión), pagos ni siquiera se habría
    // pedido todavía mientras transacciones sigue pendiente.
    let resolveTransactions!: (value: never[]) => void;
    let resolvePayments!: (value: never[]) => void;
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

    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
    expect(mockedGetUserPayments).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveTransactions([]);
      resolvePayments([]);
    });

    act(() => tree.unmount());
  });
});

describe("AuthProvider — espacio personal (S-04.3, ADR-0005)", () => {
  it("al iniciar sesión, asegura el espacio personal y guarda su id como activeSpaceId", async () => {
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

    await act(async () => {
      authCallback(makeUser({ uid: "u1", displayName: "Juan" }));
    });

    expect(mockedEnsurePersonalSpace).toHaveBeenCalledWith("u1", "Juan");
    expect(useStore.getState().activeSpaceId).toBe("space-1");
    act(() => tree.unmount());
  });

  it("encadena ensureUnassignedAccount tras resolver el espacio, antes de fijar activeSpaceId (S-04.4, ADR-0004)", async () => {
    const callOrder: string[] = [];
    mockedEnsurePersonalSpace.mockImplementation(async () => {
      callOrder.push("ensurePersonalSpace");
      return "space-1";
    });
    mockedEnsureUnassignedAccount.mockImplementation(async () => {
      callOrder.push("ensureUnassignedAccount");
      return "unassigned";
    });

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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(mockedEnsureUnassignedAccount).toHaveBeenCalledWith("space-1", "u1");
    expect(callOrder).toEqual(["ensurePersonalSpace", "ensureUnassignedAccount"]);
    expect(useStore.getState().activeSpaceId).toBe("space-1");
    act(() => tree.unmount());
  });

  it("materializa las recurrencias del espacio tras fijar activeSpaceId (S-07.1, plan §8.4)", async () => {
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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(mockedMaterializeSpaceRecurrences).toHaveBeenCalledWith("space-1");
    act(() => tree.unmount());
  });

  it("un fallo de materializeSpaceRecurrences no impide fijar activeSpaceId (se reporta a consola)", async () => {
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockedMaterializeSpaceRecurrences.mockRejectedValueOnce(new Error("permission-denied"));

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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(useStore.getState().activeSpaceId).toBe("space-1");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudieron materializar las recurrencias del espacio:",
      expect.any(Error)
    );
    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("un fallo de reconcileSpaceBillNotifications no impide fijar activeSpaceId (se reporta a consola)", async () => {
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockedReconcileSpaceBillNotifications.mockRejectedValueOnce(new Error("permission-denied"));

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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(useStore.getState().activeSpaceId).toBe("space-1");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudieron reconciliar las notificaciones de obligaciones:",
      expect.any(Error)
    );
    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("un fallo al asegurar el espacio no bloquea el resto del bootstrap ni deja una promesa sin capturar", async () => {
    mockedEnsurePersonalSpace.mockRejectedValue(new Error("permission-denied"));
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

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

    await act(async () => {
      authCallback(makeUser());
    });

    expect(mockedGetUserTransactions).toHaveBeenCalledTimes(1);
    expect(mockedGetUserPayments).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo preparar el espacio personal:",
      expect.any(Error)
    );

    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("AuthProvider — flag de cutover (S-INS.3, ADR-0012)", () => {
  it("al iniciar sesión, asegura el flag de cutover del usuario", async () => {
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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(mockedEnsureCutoverFlag).toHaveBeenCalledWith("u1");
    act(() => tree.unmount());
  });

  it("invalida la query de cutoverFlag tras asegurarlo, para que useDataVersion recoja v2 sin reiniciar la app", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
    });

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["cutoverFlag", "u1"] });
    invalidateSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("un fallo al asegurar el flag de cutover no bloquea el resto del bootstrap (se reporta a consola)", async () => {
    mockedEnsureCutoverFlag.mockRejectedValue(new Error("permission-denied"));
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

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

    await act(async () => {
      authCallback(makeUser({ uid: "u1" }));
    });

    expect(useStore.getState().activeSpaceId).toBe("space-1");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo activar el flag de cutover:",
      expect.any(Error)
    );
    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("AuthProvider — cache de React Query (S-04.2)", () => {
  it("limpia queryClient al cerrar sesión, para que no se filtre cache de un usuario al siguiente", async () => {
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

    // Login primero (rama que NO limpia), para que el clear que se verifica
    // abajo sea el del logout real, no el del montaje inicial (user
    // arranca en null, así que el propio mount ya pasa una vez por la rama
    // de reset).
    await act(async () => {
      authCallback(makeUser());
    });

    queryClient.setQueryData(["categories", "u1"], [{ id: "c1" }]);
    const clearSpy = jest.spyOn(queryClient, "clear");

    await act(async () => {
      authCallback(null);
    });

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(["categories", "u1"])).toBeUndefined();

    clearSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("AuthProvider — login con Google (sesión insertada, prioridad de producto)", () => {
  it("llama a handleGoogleAuth del hook cuando la solicitud ya está lista", async () => {
    const handleGoogleAuth = jest.fn().mockResolvedValue(undefined);
    mockedUseGoogleAuth.mockReturnValue({
      handleGoogleAuth,
      userCredential: null,
      error: null,
      request: {},
    });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <GoogleProbe />
        </AuthProvider>
      );
    });

    await act(async () => {
      tree.root.findAllByType(Text)[0].props.onPress();
    });

    expect(handleGoogleAuth).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("no llama a handleGoogleAuth y muestra un error claro si la solicitud aún no está lista", async () => {
    const handleGoogleAuth = jest.fn();
    mockedUseGoogleAuth.mockReturnValue({
      handleGoogleAuth,
      userCredential: null,
      error: null,
      request: null,
    });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <GoogleProbe />
        </AuthProvider>
      );
    });

    await act(async () => {
      tree.root.findAllByType(Text)[0].props.onPress();
    });

    expect(handleGoogleAuth).not.toHaveBeenCalled();
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (c) =>
          typeof c === "string" &&
          c.includes("Google no está disponible en este momento")
      )
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("traslada al error compartido lo que reporte useGoogleAuth (p. ej. un fallo tras volver del navegador)", async () => {
    mockedUseGoogleAuth.mockReturnValue({
      handleGoogleAuth: jest.fn(),
      userCredential: null,
      error: "Google Sign-In cancelado",
      request: {},
    });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AuthProvider>
          <GoogleProbe />
        </AuthProvider>
      );
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(
      texts.some(
        (c) =>
          typeof c === "string" && c.includes("Google Sign-In cancelado")
      )
    ).toBe(true);
    act(() => tree.unmount());
  });
});
