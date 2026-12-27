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
import { createUserWithEmailAndPassword, fetchSignInMethodsForEmail, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile, User } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./useAuth";
import { useGoogleAuth } from "../../hooks/useGoogleAuth";
import { sendPasswordReset, sendVerification } from "../../features/account-email/repository";
import { ensurePrivacyPolicyAvailable, privacyPolicyUnavailable } from "../../features/privacy-consent/notice";
import { getUserTransactions } from "../../services/transactions";
import { getUserPayments } from "../../services/payments";
import { ensurePersonalSpace } from "../../data/firebase/repositories/spacesRepository";
import { ensureUnassignedAccount } from "../../data/firebase/repositories/accountsRepository";
import { ensureCutoverFlag, getCutoverFlagFromServer } from "../../data/firebase/repositories/cutoverFlagsRepository";
import { materializeSpaceRecurrences } from "../../features/recurrence/materializeSpaceRecurrences";
import { reconcileSpaceBillNotifications } from "../../features/notifications/reconcileSpaceBillNotifications";
import { queryClient } from "../../data/react-query/queryClient";
import { clearDetectedDrafts } from "../../features/bank-alerts/drafts/draftStore";
import { clearDetection } from "../../features/bank-alerts/detection/settings";
import { syncPendingNotice } from "../../features/bank-alerts/notification";
import { clearSharedExports } from "../../features/export/deliverFile";
import { setBillReminderOwner } from "../../features/notifications/billReminderOwner";
import { useStore } from "../../store";

jest.mock("../../database", () => ({ auth: {} }));
jest.mock("../../features/account-email/repository", () => ({
  sendVerification: jest.fn(),
  sendPasswordReset: jest.fn(),
}));
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));
const mockRecordConsent = jest.fn();
jest.mock("../../features/privacy-consent/repository", () => ({
  recordPrivacyConsent: (...args: unknown[]) => mockRecordConsent(...args),
}));
jest.mock("../../features/privacy-consent/notice", () => ({
  ...jest.requireActual("../../features/privacy-consent/notice"),
  ensurePrivacyPolicyAvailable: jest.fn().mockResolvedValue(undefined),
}));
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
  getCutoverFlagFromServer: jest.fn(),
  ensureCutoverFlag: jest.fn(),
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
const mockSecureStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockSecureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockSecureStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockSecureStore.delete(key); },
}));
jest.mock("../../features/bank-alerts/drafts/draftStore", () => ({
  clearDetectedDrafts: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../features/bank-alerts/detection/settings", () => ({
  clearDetection: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../features/bank-alerts/notification", () => ({
  syncPendingNotice: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../features/notifications/billReminderOwner", () => ({
  setBillReminderOwner: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../features/export/deliverFile", () => ({ clearSharedExports: jest.fn() }));
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  fetchSignInMethodsForEmail: jest.fn(),
}));

const mockedOnAuthStateChanged = onAuthStateChanged as jest.Mock;
const mockedGetUserTransactions = getUserTransactions as jest.Mock;
const mockedGetUserPayments = getUserPayments as jest.Mock;
const mockedEnsurePersonalSpace = ensurePersonalSpace as jest.Mock;
const mockedEnsureUnassignedAccount = ensureUnassignedAccount as jest.Mock;
const mockedEnsureCutoverFlag = ensureCutoverFlag as jest.Mock;
const mockedGetCutoverFlag = getCutoverFlagFromServer as jest.Mock;
const mockedMaterializeSpaceRecurrences = materializeSpaceRecurrences as jest.Mock;
const mockedReconcileSpaceBillNotifications = reconcileSpaceBillNotifications as jest.Mock;
const mockedUseGoogleAuth = useGoogleAuth as jest.Mock;

const makeUser = (overrides: Partial<User> = {}): User =>
  ({ uid: "u1", email: "a@a.com", emailVerified: true, ...overrides } as User);

// Consumidor mínimo para leer isLoading/user desde fuera sin renderizar toda
// la app: expone el estado como texto plano, legible con findAllByType(Text).
const Probe = () => {
  const { isLoading, user, workspaceStatus, retryWorkspace } = useAuth();
  return (
    <>
      <Text>{`loading:${isLoading} user:${user?.uid ?? "null"}`}</Text>
      <Text testID="workspace-status" onPress={retryWorkspace}>{workspaceStatus}</Text>
    </>
  );
};

// Como el Probe de arriba, pero también expone handleGoogleLogin/error para
// las pruebas de wiring de Google (más abajo).
const GoogleProbe = () => {
  const { handleGoogleLogin, error } = useAuth();
  return (
    <>
      <Text onPress={() => handleGoogleLogin(false, "v1")}>google-login-trigger</Text>
      <Text>{`error:${error ?? "null"}`}</Text>
    </>
  );
};

beforeEach(() => {
  delete jest.requireMock("../../database").auth.currentUser;
  jest.mocked(AsyncStorage.getItem).mockReset().mockResolvedValue(null);
  mockRecordConsent.mockReset().mockResolvedValue(undefined);
  mockedOnAuthStateChanged.mockReset();
  mockedGetUserTransactions.mockReset().mockResolvedValue([]);
  mockedGetUserPayments.mockReset().mockResolvedValue([]);
  mockedEnsurePersonalSpace.mockReset().mockResolvedValue("space-1");
  mockedEnsureUnassignedAccount.mockReset().mockResolvedValue("unassigned");
  mockedEnsureCutoverFlag.mockReset();
  mockedGetCutoverFlag.mockReset().mockResolvedValue(null);
  mockedMaterializeSpaceRecurrences.mockReset().mockResolvedValue(undefined);
  mockedReconcileSpaceBillNotifications.mockReset().mockResolvedValue(undefined);
  useStore.getState().reset();
  mockedUseGoogleAuth.mockReset().mockReturnValue({
    handleGoogleAuth: jest.fn(),
    forgetGoogleAccount: jest.fn(),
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

describe("AuthProvider — entrada v2", () => {
  it("solo prepara una cuenta verificada, sin flag ni precarga de datos v1", async () => {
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

    await act(async () => { authCallback(makeUser({ emailVerified: false })); });
    expect(signOut).toHaveBeenCalled();
    expect(mockedGetCutoverFlag).not.toHaveBeenCalled();
    expect(mockedEnsurePersonalSpace).not.toHaveBeenCalled();

    await act(async () => { authCallback(makeUser()); });
    expect(useStore.getState().activeSpaceId).toBe("space-1");
    expect(mockedGetCutoverFlag).toHaveBeenCalledWith("u1");
    expect(mockedEnsureCutoverFlag).not.toHaveBeenCalled();
    expect(mockedGetUserTransactions).not.toHaveBeenCalled();
    expect(mockedGetUserPayments).not.toHaveBeenCalled();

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

  it("expone error y permite reintentar cuando falla la cuenta inicial", async () => {
    mockedEnsureUnassignedAccount.mockRejectedValueOnce(new Error("permission-denied"));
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

    expect(useStore.getState().activeSpaceId).toBeNull();
    const status = () => tree.root.findAllByType(Text)
      .find((node) => node.props.testID === "workspace-status")!;
    expect(status().props.children).toBe("error");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo preparar el espacio personal:",
      expect.any(Error)
    );

    let finish!: () => void;
    mockedEnsureUnassignedAccount.mockReturnValueOnce(new Promise((resolve) => {
      finish = () => resolve("unassigned");
    }));
    act(() => status().props.onPress());
    expect(status().props.children).toBe("loading");
    await act(async () => finish());
    expect(status().props.children).toBe("ready");
    expect(useStore.getState().activeSpaceId).toBe("space-1");

    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("AuthProvider — flag de cutover (S-INS.3, ADR-0012)", () => {
  it("reutiliza la identidad y el espacio de una cuenta v2 existente", async () => {
    mockedGetCutoverFlag.mockResolvedValue({ uid: "existing", schemaVersion: 2 });
    mockedEnsurePersonalSpace.mockResolvedValue("existing-space");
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
      authCallback(makeUser({ uid: "existing" }));
    });

    expect(mockedEnsureUnassignedAccount).toHaveBeenCalledWith("existing-space", "existing");
    expect(useStore.getState().activeSpaceId).toBe("existing-space");
    expect(mockedEnsureCutoverFlag).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("contiene el rollback explícito a v1 sin preparar otro espacio ni tocar el flag", async () => {
    mockedGetCutoverFlag.mockResolvedValue({ uid: "u1", schemaVersion: 1 });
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

    expect(tree.root.findAllByType(Text).some((node) => node.props.children === "legacy")).toBe(true);
    expect(mockedEnsurePersonalSpace).not.toHaveBeenCalled();
    expect(mockedEnsureCutoverFlag).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("si falla el servidor no abre v2; reintenta y respeta el rollback confirmado", async () => {
    mockedGetCutoverFlag
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce({ uid: "u1", schemaVersion: 1 });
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

    expect(useStore.getState().activeSpaceId).toBeNull();
    expect(mockedEnsurePersonalSpace).not.toHaveBeenCalled();
    const status = () => tree.root.findAllByType(Text)
      .find((node) => node.props.testID === "workspace-status")!;
    expect(status().props.children).toBe("error");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "No se pudo preparar el espacio personal:",
      expect.any(Error)
    );
    await act(async () => status().props.onPress());
    expect(status().props.children).toBe("legacy");
    expect(mockedGetCutoverFlag.mock.calls).toEqual([["u1"], ["u1"]]);
    expect(mockedEnsurePersonalSpace).not.toHaveBeenCalled();
    expect(mockedEnsureCutoverFlag).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("descarta una preparación pendiente de A al cambiar directamente a B", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    let finishA!: (spaceId: string) => void;
    let finishB!: (spaceId: string) => void;
    mockedEnsurePersonalSpace
      .mockReturnValueOnce(new Promise<string>((resolve) => { finishA = resolve; }))
      .mockReturnValueOnce(new Promise<string>((resolve) => { finishB = resolve; }));

    let tree!: ReturnType<typeof renderer.create>;
    act(() => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
    const status = () => tree.root.findAllByType(Text)
      .find((node) => node.props.testID === "workspace-status")?.props.children;

    await act(async () => { authCallback(makeUser({ uid: "a" })); });
    expect(status()).toBe("loading");
    expect(mockedEnsurePersonalSpace).toHaveBeenCalledWith("a", expect.any(String));
    queryClient.setQueryData(["spaces", "a"], ["space-a"]);

    await act(async () => { authCallback(makeUser({ uid: "b" })); });
    expect(queryClient.getQueryData(["spaces", "a"])).toBeUndefined();
    expect(mockedEnsurePersonalSpace).toHaveBeenLastCalledWith("b", expect.any(String));
    await act(async () => { finishA("space-a"); });
    expect(status()).toBe("loading");
    expect(useStore.getState().activeSpaceId).toBeNull();
    expect(mockedEnsureUnassignedAccount).not.toHaveBeenCalled();

    await act(async () => { finishB("space-b"); });
    expect(status()).toBe("ready");
    expect(useStore.getState().activeSpaceId).toBe("space-b");
    expect(mockedEnsureUnassignedAccount.mock.calls).toEqual([["space-b", "b"]]);
    act(() => tree.unmount());
  });
});

it("reintenta la autorización por correo sin repetir el alta ni adelantar la verificación", async () => {
  const { auth } = jest.requireMock("../../database");
  let notifyAuth!: (user: User | null) => Promise<void>;
  mockedOnAuthStateChanged.mockImplementation((_auth, callback) => {
    notifyAuth = callback;
    return jest.fn();
  });
  const newUser = makeUser({ emailVerified: false });
  const verify = jest.mocked(sendVerification);
  const logout = jest.mocked(signOut);
  verify.mockClear();
  logout.mockClear();
  jest.mocked(fetchSignInMethodsForEmail).mockResolvedValue([]);
  jest.mocked(createUserWithEmailAndPassword).mockImplementation(async () => {
    auth.currentUser = newUser;
    await notifyAuth(newUser);
    return { user: newUser } as Awaited<ReturnType<typeof createUserWithEmailAndPassword>>;
  });
  mockRecordConsent.mockRejectedValueOnce(new Error("servidor inaccesible"));
  const ConsentProbe = () => {
    const state = useAuth();
    return <>
      <Text onPress={() => state.handleRegister("a@a.com", "password", "Ana", "v1").catch(() => undefined)}>alta</Text>
      <Text onPress={state.privacyConsent?.retry}>reintentar</Text>
    </>;
  };
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><ConsentProbe /></AuthProvider>); });
  const press = (label: string) => tree.root.findAllByType(Text).find((node) => node.props.children === label)!.props.onPress();
  await act(async () => { await press("alta"); });
  expect(mockRecordConsent).toHaveBeenCalledWith("v1", "u1");
  expect(logout).not.toHaveBeenCalled();
  expect(verify).not.toHaveBeenCalled();
  await act(async () => { await press("reintentar"); });
  expect(createUserWithEmailAndPassword).toHaveBeenCalledTimes(1);
  expect(mockRecordConsent).toHaveBeenCalledTimes(2);
  expect(updateProfile).toHaveBeenLastCalledWith(newUser, { displayName: "Ana" });
  expect(verify).toHaveBeenCalledWith(newUser);
  act(() => tree.unmount());
  delete auth.currentUser;
});

it("no prepara Personal hasta que Google tenga un comprobante confirmado", async () => {
  const { auth } = jest.requireMock("../../database");
  const googleUser = makeUser({ uid: "google-uid" });
  let notifyAuth!: (user: User | null) => Promise<void>;
  mockedOnAuthStateChanged.mockImplementation((_auth, callback) => {
    notifyAuth = callback;
    return jest.fn();
  });
  const handleGoogleAuth = jest.fn(async () => {
    auth.currentUser = googleUser;
    await notifyAuth(googleUser);
    return { user: googleUser };
  });
  mockedUseGoogleAuth.mockReturnValue({ request: true, handleGoogleAuth });
  let confirm!: () => void;
  mockRecordConsent.mockImplementation(() => new Promise<void>((resolve) => { confirm = resolve; }));
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><GoogleProbe /></AuthProvider>); });
  const trigger = tree.root.findAllByType(Text).find((node) => node.props.children === "google-login-trigger")!;
  let login!: Promise<void>;
  await act(async () => { login = trigger.props.onPress(); });
  expect(mockRecordConsent).toHaveBeenCalledWith("v1", "google-uid");
  expect(mockedEnsurePersonalSpace).not.toHaveBeenCalled();
  await act(async () => { confirm(); await login; });
  expect(mockedEnsurePersonalSpace).toHaveBeenCalledWith("google-uid", "a@a.com");
  act(() => tree.unmount());
  delete auth.currentUser;
});

it("si cambia el UID mientras se envía la verificación, no cierra la cuenta nueva", async () => {
  const { auth } = jest.requireMock("../../database");
  const newUser = makeUser({ emailVerified: false });
  const differentUser = makeUser({ uid: "otra-cuenta" });
  let notifyAuth!: (user: User | null) => Promise<void>;
  mockedOnAuthStateChanged.mockImplementation((_auth, callback) => {
    notifyAuth = callback;
    return jest.fn();
  });
  const logout = jest.mocked(signOut);
  logout.mockClear();
  jest.mocked(fetchSignInMethodsForEmail).mockResolvedValue([]);
  jest.mocked(createUserWithEmailAndPassword).mockImplementation(async () => {
    auth.currentUser = newUser;
    await notifyAuth(newUser);
    return { user: newUser } as Awaited<ReturnType<typeof createUserWithEmailAndPassword>>;
  });
  jest.mocked(sendVerification).mockImplementationOnce(async () => {
    auth.currentUser = differentUser;
    await notifyAuth(differentUser);
  });
  const SignUpProbe = () => {
    const { handleRegister } = useAuth();
    return <Text onPress={() => handleRegister("a@a.com", "password", "Ana", "v1").catch(() => undefined)}>alta</Text>;
  };
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><SignUpProbe /></AuthProvider>); });
  await act(async () => { await tree.root.findByType(Text).props.onPress(); });
  expect(logout).not.toHaveBeenCalled();
  expect(mockedEnsurePersonalSpace).toHaveBeenCalledWith("otra-cuenta", "a@a.com");
  act(() => tree.unmount());
  delete auth.currentUser;
});

it("no reutiliza la autorización pendiente de otro UID al restaurar la sesión", async () => {
  jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === "easy-expenses:privacy-consent:otra-cuenta" ? "v1" : null);
  let notifyAuth!: (user: User | null) => Promise<void>;
  mockedOnAuthStateChanged.mockImplementation((_auth, callback) => {
    notifyAuth = callback;
    return jest.fn();
  });
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
  await act(async () => { await notifyAuth(makeUser({ uid: "cuenta-activa" })); });
  expect(mockRecordConsent).not.toHaveBeenCalled();
  expect(mockedEnsurePersonalSpace).toHaveBeenCalledWith("cuenta-activa", "a@a.com");
  act(() => tree.unmount());
});

it("tras autenticar un correo sin verificar, recupera un intento sin UID solo con nueva confirmación", async () => {
  const { auth } = jest.requireMock("../../database");
  const candidate = makeUser({ emailVerified: false });
  jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === "easy-expenses:privacy-consent:unbound" ? "v1" : null);
  jest.mocked(signInWithEmailAndPassword).mockImplementationOnce(async () => {
    auth.currentUser = candidate;
    return { user: candidate } as Awaited<ReturnType<typeof signInWithEmailAndPassword>>;
  });
  const Consumer = () => {
    const { handleLogin, privacyConsent } = useAuth();
    return <>
      <Text onPress={() => handleLogin("a@a.com", "password")}>entrar</Text>
      {privacyConsent?.needsAuthorization ? <Text onPress={privacyConsent.retry}>autorizar</Text> : null}
    </>;
  };
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><Consumer /></AuthProvider>); });
  const press = (label: string) => tree.root.findAllByType(Text).find((node) => node.props.children === label)!.props.onPress();
  await act(async () => { await press("entrar"); });
  expect(mockRecordConsent).not.toHaveBeenCalled();
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(`easy-expenses:privacy-consent:${candidate.uid}`, JSON.stringify({ version: null }));
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith("easy-expenses:privacy-consent:unbound");
  await act(async () => { await press("autorizar"); });
  expect(mockRecordConsent).toHaveBeenCalledWith("v1", candidate.uid);
  expect(sendVerification).toHaveBeenCalledWith(candidate);
  act(() => tree.unmount());
});

it("al reabrir la app, recupera el nombre pendiente para el UID que hizo el alta", async () => {
  const { auth } = jest.requireMock("../../database");
  const candidate = makeUser({ emailVerified: false });
  auth.currentUser = candidate;
  jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === `easy-expenses:privacy-consent:${candidate.uid}` ? JSON.stringify({ version: "v1", displayName: "Nombre elegido" }) : null);
  let notifyAuth!: (user: User | null) => Promise<void>;
  mockedOnAuthStateChanged.mockImplementation((_auth, callback) => {
    notifyAuth = callback;
    return jest.fn();
  });
  const Consumer = () => {
    const { privacyConsent } = useAuth();
    return <Text onPress={privacyConsent?.retry}>{privacyConsent?.needsAuthorization ? "autorizar" : "reintentar"}</Text>;
  };
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => { tree = renderer.create(<AuthProvider><Consumer /></AuthProvider>); });
  await act(async () => { await notifyAuth(candidate); });
  expect(tree.root.findByType(Text).props.children).toBe("reintentar");
  await act(async () => { await tree.root.findByType(Text).props.onPress(); });
  expect(updateProfile).toHaveBeenLastCalledWith(candidate, { displayName: "Nombre elegido" });
  expect(mockRecordConsent).toHaveBeenCalledWith("v1", candidate.uid);
  act(() => tree.unmount());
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

    // Instalar el spy después del login para medir solo el logout.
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

describe("AuthProvider - login con Google (sesión insertada, prioridad de producto)", () => {
  it("no inicia sesión con Google si no se puede abrir la política", async () => {
    const handleGoogleAuth = jest.fn().mockResolvedValue(undefined);
    mockedUseGoogleAuth.mockReturnValue({ request: true, handleGoogleAuth });
    jest.mocked(ensurePrivacyPolicyAvailable).mockRejectedValueOnce(new Error(privacyPolicyUnavailable));
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><GoogleProbe /></AuthProvider>); });
    const trigger = tree.root.findByProps({ children: "google-login-trigger" });

    await act(async () => { await trigger.props.onPress(); });

    expect(handleGoogleAuth).not.toHaveBeenCalled();
    expect(mockRecordConsent).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(Text).map((node) => node.props.children))
      .toContain(`error:${privacyPolicyUnavailable}`);
    act(() => tree.unmount());
  });

  it("un fallo sin explicar no muestra su mensaje técnico", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockedUseGoogleAuth.mockReturnValue({ request: true, handleGoogleAuth: jest.fn().mockRejectedValue(new Error("INTERNAL ASSERTION")) });
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><GoogleProbe /></AuthProvider>); });
    await act(async () => { await tree.root.findByProps({ children: "google-login-trigger" }).props.onPress(); });
    expect(tree.root.findAllByType(Text).map((node) => node.props.children))
      .toContain("error:No pudimos completar la acción. Revisa tu conexión e inténtalo de nuevo.");
    act(() => tree.unmount());
    consoleError.mockRestore();
  });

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
          c.includes("No pudimos entrar con Google. Espera unos segundos")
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

describe("AuthProvider — alertas bancarias detectadas", () => {
  // Uids kept by each cleanup call: the session user must always be among them.
  const kept = () => jest.mocked(clearDetectedDrafts).mock.calls.map(([filter]) => filter.exceptUid);

  it("al arrancar borra los borradores de otras cuentas y no antes de conocer la sesión", async () => {
    let notifyAuth!: (user: User | null) => Promise<void>;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      notifyAuth = cb;
      return jest.fn();
    });
    jest.mocked(clearDetectedDrafts).mockClear();
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
    expect(kept()).toEqual([]);
    await act(async () => { await notifyAuth(makeUser()); });
    expect(kept()).toEqual(["u1"]);
    act(() => tree.unmount());
  });

  it.each([
    ["con la sesión restaurada quita del disco solo los caducados", "u1", ["vigente"]],
    ["sin sesión no queda ninguno en el disco", undefined, undefined],
  ])("al abrir la app %s, sin abrir la bandeja", async (_case, uid, ids) => {
    const key = "bankAlertDrafts.v1";
    const now = Date.now();
    const entry = (id: string, expiresAt: number) => ({
      id, uid: "u1", spaceId: "s1", draft: { civilDate: "2026-12-21" }, createdAt: expiresAt - 72 * 3600_000, expiresAt,
    });
    mockSecureStore.set(key, JSON.stringify([entry("caducado", now - 1), entry("vigente", now + 3600_000)]));
    jest.mocked(clearDetectedDrafts).mockImplementation(
      jest.requireActual("../../features/bank-alerts/drafts/draftStore").clearDetectedDrafts,
    );
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => { void cb(uid ? makeUser({ uid }) : null); return jest.fn(); });
    let tree!: ReturnType<typeof renderer.create>;
    try {
      await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
      await act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
      const saved = mockSecureStore.get(key);
      expect(saved && JSON.parse(saved).map(({ id }: { id: string }) => id)).toEqual(ids);
    } finally {
      act(() => tree.unmount());
      jest.mocked(clearDetectedDrafts).mockReset().mockResolvedValue(undefined);
      mockSecureStore.clear();
    }
  });

  it("cerrar sesión retira el aviso después de borrar los borradores, aunque el borrado falle", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const clear = jest.mocked(clearDetectedDrafts);
    const sync = jest.mocked(syncPendingNotice);
    sync.mockClear();
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
    await act(async () => { authCallback(makeUser()); });
    // Someone still signed in keeps their notice.
    expect(sync).not.toHaveBeenCalled();

    let fail!: (error: Error) => void;
    clear.mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { fail = reject; }));
    await act(async () => { authCallback(null); });
    expect(sync).not.toHaveBeenCalled();
    await act(async () => { fail(new Error("keystore")); });
    expect(sync.mock.calls).toEqual([[undefined, undefined]]);
    act(() => tree.unmount());
    consoleError.mockRestore();
  });

  it("detiene la captura con la misma cuenta que los borradores, y un fallo no impide borrarlos", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const stop = jest.mocked(clearDetection);
    stop.mockClear();
    jest.mocked(clearDetectedDrafts).mockClear();
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
    expect(stop).not.toHaveBeenCalled();
    await act(async () => { authCallback(makeUser()); });
    stop.mockRejectedValueOnce(new Error("keystore"));
    await act(async () => { authCallback(null); });
    expect(stop.mock.calls).toEqual([[{ exceptUid: "u1" }], [{ exceptUid: undefined }]]);
    expect(kept()).toEqual(["u1", undefined]);
    act(() => tree.unmount());
    consoleError.mockRestore();
  });

  it("si signOut falla, handleLogout entrega el error, lo registra y conserva la sesión", async () => {
    let notifyAuth!: (user: User | null) => Promise<void>;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      notifyAuth = cb;
      return jest.fn();
    });
    const LogoutProbe = () => {
      const { user, error, handleLogout } = useAuth();
      return <Text onPress={() => handleLogout()}>{`user:${user?.uid ?? "null"} error:${error ?? "none"}`}</Text>;
    };
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><LogoutProbe /></AuthProvider>); });
    await act(async () => { await notifyAuth(makeUser()); });
    jest.mocked(signOut).mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await expect(tree.root.findByType(Text).props.onPress()).rejects.toThrow("offline"); });
    expect(tree.root.findByType(Text).props.children).toBe("user:u1 error:No pudimos completar la acción. Revisa tu conexión e inténtalo de nuevo.");
    act(() => tree.unmount());
  });

  it("cerrar sesión borra los borradores del uid", async () => {
    let authCallback!: (user: User | null) => void;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      authCallback = cb;
      return jest.fn();
    });
    const clear = jest.mocked(clearDetectedDrafts);
    clear.mockClear();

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
    expect(kept()).toEqual(["u1"]);

    await act(async () => {
      authCallback(null);
    });
    expect(kept()).toEqual(["u1", undefined]);
    act(() => tree.unmount());
  });

  it("no borra los borradores si la misma cuenta pasa a recuperar la autorización; sí al cerrar sesión desde ahí", async () => {
    const { auth } = jest.requireMock("../../database");
    let notifyAuth!: (user: User | null) => Promise<void>;
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      notifyAuth = cb;
      return jest.fn();
    });
    const clear = jest.mocked(clearDetectedDrafts);
    clear.mockClear();
    const LogoutProbe = () => {
      const { user, privacyConsent, handleLogout } = useAuth();
      return <Text onPress={() => handleLogout()}>{`user:${user?.uid ?? "null"} consent:${privacyConsent?.user.uid ?? "none"}`}</Text>;
    };
    const user = makeUser();
    auth.currentUser = user;
    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => { tree = renderer.create(<AuthProvider><LogoutProbe /></AuthProvider>); });
    await act(async () => { await notifyAuth(user); });
    // The same Firebase user is reported again with a pending authorization:
    // `user` becomes null while the session (and Firebase) still belong to u1.
    jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
      key === "easy-expenses:privacy-consent:u1" ? JSON.stringify({ version: "v1" }) : null);
    await act(async () => { await notifyAuth(user); });
    expect(tree.root.findByType(Text).props.children).toBe("user:null consent:u1");
    // Reported once more: the recovery state is reset while the pending consent is read.
    let releaseRead!: () => void;
    const reading = new Promise<void>((resolve) => { releaseRead = resolve; });
    jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) => {
      await reading;
      return key === "easy-expenses:privacy-consent:u1" ? JSON.stringify({ version: "v1" }) : null;
    });
    let observed!: Promise<void>;
    await act(async () => { observed = notifyAuth(user); });
    expect(tree.root.findByType(Text).props.children).toBe("user:null consent:none");
    await act(async () => { releaseRead(); await observed; });
    expect(kept().every((keptUid) => keptUid === "u1")).toBe(true);

    auth.currentUser = null;
    await act(async () => { await tree.root.findByType(Text).props.onPress(); });
    expect(kept().at(-1)).toBeUndefined();
    act(() => tree.unmount());
    delete auth.currentUser;
  });
});

describe("AuthProvider — lo que la persona deja en el teléfono", () => {
  let notifyAuth!: (user: User | null) => Promise<void>;
  let tree!: ReturnType<typeof renderer.create>;
  const forgetGoogleAccount = jest.fn();
  const owners = () => jest.mocked(setBillReminderOwner).mock.calls;
  const LogoutProbe = () => {
    const { user, handleLogout } = useAuth();
    return <Text onPress={() => handleLogout()}>{user?.uid ?? "sin sesión"}</Text>;
  };
  const start = async () => {
    await act(async () => { tree = renderer.create(<AuthProvider><LogoutProbe /></AuthProvider>); });
  };
  const logout = () => act(async () => { await tree.root.findByType(Text).props.onPress(); });

  beforeEach(() => {
    jest.mocked(setBillReminderOwner).mockClear();
    jest.mocked(clearSharedExports).mockClear();
    forgetGoogleAccount.mockReset();
    mockedUseGoogleAuth.mockReturnValue({ handleGoogleAuth: jest.fn(), forgetGoogleAccount, error: null, request: true });
    mockedOnAuthStateChanged.mockImplementation((_auth, cb) => {
      notifyAuth = cb;
      return jest.fn();
    });
  });
  afterEach(() => act(() => tree.unmount()));

  it("no toca nada mientras se comprueba la sesión, y con ella indica de quién son los recordatorios", async () => {
    await start();
    expect(owners()).toEqual([]);
    await act(async () => { await notifyAuth(makeUser()); });
    expect(owners()).toEqual([["u1"], ["u1", "space-1"]]);
    expect(clearSharedExports).not.toHaveBeenCalled();
  });

  it("en un arranque sin conexión conserva los recordatorios de la persona", async () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);
    mockedGetCutoverFlag.mockRejectedValue(new Error("unavailable"));
    await start();
    await act(async () => { await notifyAuth(makeUser()); });
    // Sin el espacio no se decide sobre los que no dicen de quién son.
    expect(owners()).toEqual([["u1"]]);
    consoleError.mockRestore();
  });

  it("al salir quita los recordatorios, el Excel y la cuenta de Google, y al volver a entrar los programa otra vez", async () => {
    await start();
    await act(async () => { await notifyAuth(makeUser()); });
    expect(mockedReconcileSpaceBillNotifications).toHaveBeenCalledTimes(1);
    await logout();
    expect(owners().at(-1)).toEqual([undefined]);
    expect(clearSharedExports).toHaveBeenCalledTimes(1);
    expect(forgetGoogleAccount).toHaveBeenCalledTimes(1);

    await act(async () => { await notifyAuth(makeUser()); });
    expect(owners().slice(-2)).toEqual([["u1"], ["u1", "space-1"]]);
    expect(mockedReconcileSpaceBillNotifications).toHaveBeenCalledTimes(2);
    expect(mockedReconcileSpaceBillNotifications).toHaveBeenLastCalledWith("space-1");
  });

  it("también los quita si la sesión termina por eliminar la cuenta, sin pasar por «Cerrar sesión»", async () => {
    await start();
    await act(async () => { await notifyAuth(makeUser()); });
    await act(async () => { await notifyAuth(null); });
    expect(owners().at(-1)).toEqual([undefined]);
    expect(clearSharedExports).toHaveBeenCalledTimes(1);
  });

  it("no los quita mientras la misma cuenta recupera su autorización", async () => {
    const { auth } = jest.requireMock("../../database");
    const user = makeUser();
    auth.currentUser = user;
    await start();
    await act(async () => { await notifyAuth(user); });
    jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
      key === "easy-expenses:privacy-consent:u1" ? JSON.stringify({ version: "v1" }) : null);
    await act(async () => { await notifyAuth(user); });
    await act(async () => { await notifyAuth(user); });
    expect(owners().every(([uid]) => uid === "u1")).toBe(true);
    expect(clearSharedExports).not.toHaveBeenCalled();
  });

  it("si no se pudo cerrar la sesión, no olvida la cuenta de Google", async () => {
    await start();
    await act(async () => { await notifyAuth(makeUser()); });
    jest.mocked(signOut).mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await expect(tree.root.findByType(Text).props.onPress()).rejects.toThrow("offline"); });
    expect(forgetGoogleAccount).not.toHaveBeenCalled();
  });

  it("programa los recordatorios después de crear las cuotas que faltaban", async () => {
    let finish!: () => void;
    mockedMaterializeSpaceRecurrences.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    await start();
    await act(async () => { await notifyAuth(makeUser()); });
    expect(mockedReconcileSpaceBillNotifications).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(mockedReconcileSpaceBillNotifications).toHaveBeenCalledWith("space-1");
  });
});

it.each([["envía otro enlace", undefined], ["conserva el aviso si Firebase limita el envío", new Error("too many requests")]])(
  "al entrar con el correo sin confirmar %s", async (_name, failure) => {
    const candidate = { uid: "sin-confirmar", email: "a@a.com", emailVerified: false } as User;
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    jest.mocked(signInWithEmailAndPassword).mockImplementationOnce(async () => {
      (jest.requireMock("@/src/database").auth as { currentUser?: User }).currentUser = candidate;
      return { user: candidate } as Awaited<ReturnType<typeof signInWithEmailAndPassword>>;
    });
    const send = jest.mocked(sendVerification);
    send.mockClear();
    if (failure) send.mockRejectedValueOnce(failure); else send.mockResolvedValueOnce(undefined);
    function Probe() {
      const { handleLogin, unverifiedEmail } = useAuth();
      return <Text onPress={() => handleLogin("a@a.com", "password").catch(() => undefined)}>{String(unverifiedEmail)}</Text>;
    }
    let tree!: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
    await act(async () => { await tree.root.findByType(Text).props.onPress(); });
    expect(send).toHaveBeenCalledWith(candidate);
    expect(tree.root.findByType(Text).props.children).toBe("a@a.com");
    act(() => tree.unmount());
  });

it.each([
  ["functions/resource-exhausted", "Pediste varios correos seguidos. Espera una hora e inténtalo de nuevo."],
  ["functions/invalid-argument", "Revisa el correo: parece incompleto."],
  ["auth/network-request-failed", "Sin conexión. Revisa tu internet e inténtalo de nuevo."],
])("al recuperar la contraseña explica %s", async (code, message) => {
  jest.mocked(sendPasswordReset).mockRejectedValueOnce(new FirebaseError(code, code));
  function Probe() {
    const { handleResetPassword, error } = useAuth();
    return <Text onPress={() => handleResetPassword("a@a.com").catch(() => undefined)}>{String(error)}</Text>;
  }
  let tree!: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<AuthProvider><Probe /></AuthProvider>); });
  await act(async () => { await tree.root.findByType(Text).props.onPress(); });
  expect(tree.root.findByType(Text).props.children).toBe(message);
  act(() => tree.unmount());
});
