import React, { useState, useEffect } from "react";
import { AuthContext } from "./AuthContext";
import { auth } from "../../database";
import { useStore } from "../../store";
import { queryClient } from "../../data/react-query/queryClient";
import { ensurePersonalSpace } from "../../data/firebase/repositories/spacesRepository";
import { ensureUnassignedAccount } from "../../data/firebase/repositories/accountsRepository";
import { ensureCutoverFlag } from "../../data/firebase/repositories/cutoverFlagsRepository";
import { queryKeys } from "../../data/firebase/queries/queryKeys";
import { materializeSpaceRecurrences } from "../../features/recurrence/materializeSpaceRecurrences";
import { reconcileSpaceBillNotifications } from "../../features/notifications/reconcileSpaceBillNotifications";
import { useGoogleAuth } from "../../hooks/useGoogleAuth";
import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
  onAuthStateChanged,
  fetchSignInMethodsForEmail,
  sendEmailVerification,
  sendPasswordResetEmail,
} from "firebase/auth";

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Ha ocurrido un error inesperado";

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  // Arranca en `true`: antes de que este efecto corra, todavía no se sabe
  // si hay sesión. Empezar en `false` hacía que un consumidor montado por
  // encima del provider (bug de S-02.1 en src/app/index.tsx) leyera "no
  // está cargando" con la sesión real sin verificar todavía.
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const loadTransactions = useStore((state) => state.loadTransactions);
  const loadPayments = useStore((state) => state.loadPayments);
  const setActiveSpaceId = useStore((state) => state.setActiveSpaceId);
  const {
    handleGoogleAuth,
    request: googleAuthRequest,
    error: googleAuthError,
  } = useGoogleAuth();

  // Una sola suscripción por ciclo de vida del provider: antes este efecto
  // dependía de `user`, así que el propio `setUser` del callback disparaba
  // una re-ejecución que registraba OTRO listener sin desuscribir el
  // anterior. También devuelve `unsubscribe` para limpiar al desmontar.
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          if (firebaseUser.emailVerified) {
            setUser(firebaseUser);
          } else {
            await signOut(auth);
            setUnverifiedEmail(firebaseUser.email || null);
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setIsLoading(false);
      });
    } catch {
      setError("Error checking login state");
      setIsLoading(false);
    }
    return () => unsubscribe?.();
  }, []);

  // Bootstrap de datos separado del evento de sesión: reacciona a que
  // cambie `user` en vez de vivir dentro del callback de
  // onAuthStateChanged, para que el listener de arriba solo se preocupe de
  // la identidad de sesión. Las cargas son independientes entre sí (S-02.2):
  // antes se esperaban una tras otra (await secuencial), así que un fallo o
  // demora en una retrasaba a las demás sin motivo. Cada `loadX` ya atrapa
  // sus propios errores (ver store), así que Promise.all no necesita manejo
  // adicional de rechazo.
  // Categorías ya no se precargan aquí (S-04.2): `useCategories` (React
  // Query) se autogestiona por pantalla, con su propio loading/error/
  // reintento. Al cerrar sesión, `queryClient.clear()` evita que la cache de
  // un usuario se filtre a la sesión del siguiente.
  // S-04.3 (ADR-0005): "todo usuario recibe un espacio personal al
  // registrarse" se resuelve aquí, no en `handleRegister` — un registro por
  // email/password hace signOut() inmediatamente (pendiente de verificar
  // correo) y nunca pasa por `user`, así que crear el espacio en ese punto
  // no cubriría ni Google (login directo) ni una cuenta ya existente sin
  // espacio. `ensurePersonalSpace` es idempotente: crea el espacio solo si
  // el usuario todavía no tiene uno. Un fallo aquí no bloquea transacciones
  // ni pagos (Promise.all no espera a que se resuelva antes de continuar) y
  // se registra en consola en vez de silenciarse.
  // S-04.4 (ADR-0004): "cada espacio recibe automáticamente una cuenta 'Sin
  // asignar' al crearse" se encadena aquí, después de resolver el espacio
  // (no dentro del mismo batch de `ensurePersonalSpace`): así también
  // repara un espacio ya existente que no la tuviera, sin acoplar el
  // repositorio de espacios al de cuentas.
  // S-07.1 (plan §8.4): "materializa... al abrir la app" se encadena en el
  // mismo punto de arranque de espacio, después de fijar `activeSpaceId`
  // (no antes: no bloquea la activación del espacio ni la primera pintura
  // de las pantallas que dependen de él). `materializeSpaceRecurrences`
  // nunca lanza por diseño (reporta a consola internamente), pero se le
  // agrega `.catch` igual, mismo criterio defensivo que `ensurePersonalSpace`
  // arriba.
  // S-INS.3 (ADR-0012): `ensureCutoverFlag` corre en paralelo a la cadena de
  // espacio, no encadenado a ella — son bootstraps independientes, mismo
  // criterio que separa `loadTransactions`/`loadPayments` de la cadena de
  // espacio. Tras crearlo, invalida `queryKeys.cutoverFlag` para que
  // `useDataVersion` (y por lo tanto HomeGate/TransactionsGate/PaymentsGate/
  // ReportsGate) recojan v2 en la misma sesión, sin reiniciar la app — sin
  // esto, la primera lectura de esa query pudo haber corrido antes de que el
  // flag existiera y se habría quedado cacheada en "v1" hasta el próximo
  // remount.
  useEffect(() => {
    if (user) {
      Promise.all([
        loadTransactions(),
        loadPayments(),
        ensurePersonalSpace(user.uid, user.displayName ?? user.email ?? "Usuario")
          .then(async (spaceId) => {
            await ensureUnassignedAccount(spaceId, user.uid);
            setActiveSpaceId(spaceId);
            materializeSpaceRecurrences(spaceId).catch((error) => {
              console.error("No se pudieron materializar las recurrencias del espacio:", error);
            });
            reconcileSpaceBillNotifications(spaceId).catch((error) => {
              console.error(
                "No se pudieron reconciliar las notificaciones de obligaciones:",
                error
              );
            });
          })
          .catch((error) => {
            console.error("No se pudo preparar el espacio personal:", error);
          }),
        ensureCutoverFlag(user.uid)
          .then(() => {
            queryClient.invalidateQueries({ queryKey: queryKeys.cutoverFlag(user.uid) });
          })
          .catch((error) => {
            console.error("No se pudo activar el flag de cutover:", error);
          }),
      ]);
    } else {
      useStore.getState().reset();
      queryClient.clear();
    }
  }, [user, loadTransactions, loadPayments, setActiveSpaceId]);

  const handleRegister = async (
    email: string,
    password: string,
    displayName: string
  ) => {
    try {
      setError(null);

      const signInMethods = await fetchSignInMethodsForEmail(auth, email);

      if (signInMethods.length > 0) {
        throw new FirebaseError(
          "auth/email-already-in-use",
          "Este correo ya está registrado"
        );
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const newUser = userCredential.user;

      if (newUser) {
        await updateProfile(newUser, { displayName });
        await sendEmailVerification(newUser);

        await signOut(auth);
        setUnverifiedEmail(email);
      }
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : undefined;
      if (code === "auth/email-already-in-use") {
        setError("Este correo ya está registrado");
      } else if (code === "auth/weak-password") {
        setError(
          "La contraseña es demasiado débil. Debe tener al menos 6 caracteres."
        );
      } else if (code === "auth/invalid-email") {
        setError("El formato del correo electrónico es inválido.");
      } else {
        setError(getErrorMessage(error));
      }
      throw error;
    }
  };

  const handleLogin = async (email: string, password: string) => {
    try {
      setError(null);
      setUnverifiedEmail(null);

      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      if (!user.emailVerified) {
        await signOut(auth);
        setUnverifiedEmail(email);
        throw new FirebaseError(
          "auth/email-not-verified",
          "Por favor, verifica tu correo electrónico antes de iniciar sesión. Se ha enviado un nuevo correo de verificación."
        );
      }

      setUser(user);
      setError(null);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : undefined;
      if (code === "auth/email-not-verified") {
        setError(
          "Por favor, verifica tu correo electrónico antes de iniciar sesión. Se ha enviado un nuevo correo de verificación."
        );
      } else if (code === "auth/user-not-found") {
        setError("Usuario no encontrado. Verifica el correo electrónico.");
      } else if (code === "auth/wrong-password") {
        setError("Contraseña incorrecta. Inténtalo de nuevo.");
      } else if (code === "auth/invalid-email") {
        setError("Formato de correo electrónico inválido.");
      } else if (code === "auth/user-disabled") {
        setError("Esta cuenta ha sido deshabilitada. Contacta a soporte.");
      } else {
        setError(getErrorMessage(error));
      }
      throw error;
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setUnverifiedEmail(null);
    } catch (error) {
      setError(getErrorMessage(error));
    }
  };

  // `useGoogleAuth` resuelve la sesión (signInWithCredential) en un efecto
  // propio, de forma asíncrona respecto al tap del botón — su resultado
  // llega aquí vía `onAuthStateChanged` (arriba), no vía este handler. Solo
  // un fallo se reporta a través de su `error`, que se traslada al estado
  // compartido para que Login/Register lo muestren igual que cualquier otro
  // error de auth.
  useEffect(() => {
    if (googleAuthError) {
      setError(googleAuthError);
    }
  }, [googleAuthError]);

  const handleGoogleLogin = async (forceAccountPicker?: boolean) => {
    try {
      setError(null);
      if (!googleAuthRequest) {
        setError(
          "Inicio de sesión con Google no está disponible en este momento. Inténtalo de nuevo en unos segundos."
        );
        return;
      }
      await handleGoogleAuth(forceAccountPicker);
    } catch (error) {
      setError(getErrorMessage(error));
    }
  };

  const handleResetPassword = async (email: string) => {
    try {
      setError(null);
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : undefined;
      if (code === "auth/user-not-found") {
        setError("No existe una cuenta con este correo electrónico");
      } else if (code === "auth/invalid-email") {
        setError("Formato de correo electrónico inválido");
      } else if (code === "auth/network-request-failed") {
        setError("Sin conexión. Verifica tu internet e inténtalo de nuevo");
      } else {
        setError("Error al enviar el correo de recuperación");
      }
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        user,
        error,
        unverifiedEmail,
        handleLogin,
        handleRegister,
        handleLogout,
        handleGoogleLogin,
        handleResetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
