import React, { useState, useEffect, useRef } from "react";
import { AuthContext, type WorkspaceStatus } from "./AuthContext";
import { auth } from "../../database";
import { useStore } from "../../store";
import { queryClient } from "../../data/react-query/queryClient";
import { ensurePersonalSpace } from "../../data/firebase/repositories/spacesRepository";
import { ensureUnassignedAccount } from "../../data/firebase/repositories/accountsRepository";
import { getCutoverFlagFromServer } from "../../data/firebase/repositories/cutoverFlagsRepository";
import { materializeSpaceRecurrences } from "../../features/recurrence/materializeSpaceRecurrences";
import { reconcileSpaceBillNotifications } from "../../features/notifications/reconcileSpaceBillNotifications";
import { setBillReminderOwner } from "../../features/notifications/billReminderOwner";
import { clearSharedExports } from "../../features/export/deliverFile";
import { clearDetectedDrafts } from "../../features/bank-alerts/drafts/draftStore";
import { clearDetection } from "../../features/bank-alerts/detection/settings";
import { syncPendingNotice } from "../../features/bank-alerts/notification";
import { useGoogleAuth } from "../../hooks/useGoogleAuth";
import { ensurePrivacyPolicyAvailable, privacyNoticeVersion, privacyPolicyUnavailable } from "../../features/privacy-consent/notice";
import { beginPrivacyConsent, bindPrivacyConsent, clearPendingConsent, clearUnboundConsent, readPendingConsent, type PendingConsent } from "../../features/privacy-consent/pending";
import { recordPrivacyConsent } from "../../features/privacy-consent/repository";
import { sendPasswordReset, sendVerification } from "../../features/account-email/repository";
import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
  onAuthStateChanged,
  fetchSignInMethodsForEmail,
} from "firebase/auth";

const consentError = "No pudimos completar la autorización. Revisa tu conexión e inténtalo de nuevo.";
// Only these messages are written for people; any other one stays in the log.
const getErrorMessage = (error: unknown) => {
  if (error instanceof Error && [privacyPolicyUnavailable, consentError].includes(error.message)) return error.message;
  console.error("No se pudo completar la acción de la cuenta:", error);
  return "No pudimos completar la acción. Revisa tu conexión e inténtalo de nuevo.";
};
const currentAuthUid = () => auth.currentUser?.uid;

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  // Arranca en `true`: antes de que este efecto corra, todavía no se sabe
  // si hay sesión. Empezar en `false` hacía que un consumidor montado por
  // encima del provider (bug de S-02.1 en src/app/index.tsx) leyera "no
  // está cargando" con la sesión real sin verificar todavía.
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<{ uid: string; status: WorkspaceStatus }>();
  const [workspaceAttempt, setWorkspaceAttempt] = useState(0);
  const [consentRecovery, setConsentRecovery] = useState<PendingConsent & { user: User; error?: string }>();
  const [consentBusy, setConsentBusy] = useState(false);
  const consentInFlight = useRef(false);
  const reconcileAuth = useRef<(user: User | null) => Promise<void>>(async () => {});
  const setActiveSpaceId = useStore((state) => state.setActiveSpaceId);
  const uid = user?.uid;
  const reminderSessionUid = uid ?? consentRecovery?.user.uid;
  const displayName = user?.displayName ?? user?.email ?? "Usuario";
  const {
    handleGoogleAuth,
    forgetGoogleAccount,
    request: googleAuthRequest,
    error: googleAuthError,
  } = useGoogleAuth();

  // Una sola suscripción por ciclo de vida del provider: antes este efecto
  // dependía de `user`, así que el propio `setUser` del callback disparaba
  // una re-ejecución que registraba OTRO listener sin desuscribir el
  // anterior. También devuelve `unsubscribe` para limpiar al desmontar.
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let revision = 0;
    const observe = async (firebaseUser: User | null) => {
      const current = ++revision;
      if (consentInFlight.current) return;
      setConsentRecovery(undefined);
      if (firebaseUser) {
        const pending = await readPendingConsent(firebaseUser.uid, current === 1 || !firebaseUser.emailVerified,
          () => current === revision && !consentInFlight.current && currentAuthUid() === firebaseUser.uid)
          .catch(() => ({ version: null }));
        if (current !== revision || consentInFlight.current) return;
        if (pending) {
          setUser(null);
          setConsentRecovery({ ...pending, user: firebaseUser });
          setIsLoading(false);
          return;
        }
        if (firebaseUser.emailVerified) {
          setUser(firebaseUser);
        } else {
          setUnverifiedEmail(firebaseUser.email || null);
          setUser(null);
          await signOut(auth);
          if (current !== revision) return;
        }
      } else {
        setUser(null);
      }
      setIsLoading(false);
    };
    reconcileAuth.current = observe;
    try {
      unsubscribe = onAuthStateChanged(auth, observe);
    } catch {
      setError("No pudimos comprobar tu sesión. Cierra y vuelve a abrir la app.");
      setIsLoading(false);
    }
    return () => {
      revision += 1;
      reconcileAuth.current = async () => {};
      unsubscribe?.();
    };
  }, []);

  // Limpiar estado entre identidades, también al restaurar una sesión distinta.
  useEffect(() => {
    useStore.getState().reset();
    queryClient.clear();
  }, [uid]);

  // Detected bank-alert drafts belong to one user: drop everyone else's at startup
  // (a previous cleanup may have failed) and whenever the session changes. Falls
  // back to the Firebase session: privacy-consent recovery leaves both `user` and
  // the recovery state empty for a moment while the same user stays signed in.
  useEffect(() => {
    if (isLoading) return;
    const exceptUid = reminderSessionUid ?? currentAuthUid();
    // Queued before clearing the drafts, so an alert being processed right now sees
    // that the session is gone. Neither cleanup depends on the other succeeding.
    void clearDetection({ exceptUid }).catch((error) => {
      console.error("No se pudo detener la detección de alertas bancarias:", error);
    });
    void clearDetectedDrafts({ exceptUid }).catch((error) => {
      console.error("No se pudieron borrar las alertas bancarias detectadas:", error);
    }).then(() => {
      // After clearing, so a notice still waiting to be published finds no drafts.
      if (exceptUid === undefined) return syncPendingNotice(undefined, undefined);
    }).catch((error) => {
      console.error("No se pudo retirar el aviso de alertas bancarias:", error);
    });
  }, [isLoading, reminderSessionUid]);

  // También cubre las sesiones que terminan sin pasar por handleLogout, como al
  // eliminar la cuenta. Usa la sesión de Firebase por el mismo motivo que arriba.
  useEffect(() => {
    if (isLoading) return;
    const owner = reminderSessionUid ?? currentAuthUid();
    void setBillReminderOwner(owner).catch((error) => {
      console.error("No se pudieron limpiar los recordatorios de pago:", error);
    });
    if (owner === undefined) clearSharedExports();
  }, [isLoading, reminderSessionUid]);

  // Preparar el espacio tras iniciar sesión con una identidad verificada,
  // no durante el registro por correo. El flag nunca se crea ni se modifica:
  // solo se respeta el rollback explícito; no tener flag no impide usar v2.
  useEffect(() => {
    if (!uid) {
      setWorkspace(undefined);
      return;
    }

    let current = true;
    const prepare = async () => {
      try {
        const flag = await getCutoverFlagFromServer(uid);
        if (!current) return;
        if (flag?.schemaVersion === 1) {
          setWorkspace({ uid, status: "legacy" });
          return;
        }

        const spaceId = await ensurePersonalSpace(uid, displayName);
        if (!current) return;
        await ensureUnassignedAccount(spaceId, uid);
        if (!current) return;

        setActiveSpaceId(spaceId);
        setWorkspace({ uid, status: "ready" });
        void setBillReminderOwner(uid, spaceId).catch((error) => {
          console.error("No se pudieron limpiar los recordatorios de pago:", error);
        });
        // Los recordatorios van después para incluir las cuotas recién creadas.
        void materializeSpaceRecurrences(spaceId).catch((error) => {
          console.error("No se pudieron materializar las recurrencias del espacio:", error);
        }).then(() => current ? reconcileSpaceBillNotifications(spaceId) : undefined).catch((error) => {
          console.error("No se pudieron reconciliar las notificaciones de obligaciones:", error);
        });
      } catch (error) {
        if (!current) return;
        console.error("No se pudo preparar el espacio personal:", error);
        setWorkspace({ uid, status: "error" });
      }
    };
    setWorkspace({ uid, status: "loading" });
    void prepare();
    return () => { current = false; };
  }, [uid, displayName, workspaceAttempt, setActiveSpaceId]);

  const completeConsent = async (candidate: User, version: string, displayName?: string) => {
    if (currentAuthUid() !== candidate.uid) throw new Error(consentError);
    await bindPrivacyConsent(candidate.uid, version, displayName);
    if (displayName !== undefined) await updateProfile(candidate, { displayName });
    if (currentAuthUid() !== candidate.uid) throw new Error(consentError);
    await recordPrivacyConsent(version, candidate.uid);
    if (currentAuthUid() !== candidate.uid) throw new Error(consentError);
    if (!candidate.emailVerified) {
      await sendVerification(candidate);
      if (currentAuthUid() !== candidate.uid) throw new Error(consentError);
      await signOut(auth);
      setUnverifiedEmail(candidate.email ?? null);
    }
    await clearPendingConsent(candidate.uid);
    if (currentAuthUid() === candidate.uid) setUser(candidate);
    setConsentRecovery(undefined);
  };

  const releaseConsent = async (expectedUid: string | undefined) => {
    consentInFlight.current = false;
    // Auth fires before the command finishes. Reconcile any replacement session
    // after releasing the command instead of applying the previous outcome to it.
    if (currentAuthUid() !== expectedUid) {
      await reconcileAuth.current(auth.currentUser);
    }
  };

  const retryConsent = async () => {
    if (!consentRecovery || consentInFlight.current) return;
    consentInFlight.current = true;
    setConsentBusy(true);
    try {
      if (consentRecovery.version !== privacyNoticeVersion) await ensurePrivacyPolicyAvailable();
      await completeConsent(consentRecovery.user, privacyNoticeVersion, consentRecovery.displayName);
    } catch (error) {
      if (currentAuthUid() === consentRecovery.user.uid) {
        const message = getErrorMessage(error) === privacyPolicyUnavailable ? privacyPolicyUnavailable : consentError;
        setConsentRecovery({ ...consentRecovery, error: message });
      }
    } finally {
      await releaseConsent(consentRecovery.user.uid);
      setConsentBusy(false);
    }
  };

  const handleRegister = async (
    email: string,
    password: string,
    displayName: string,
    noticeVersion: string
  ) => {
    if (noticeVersion !== privacyNoticeVersion || consentInFlight.current || currentAuthUid()) throw new Error(consentError);
    consentInFlight.current = true;
    let candidate: User | undefined;
    try {
      setError(null);
      await ensurePrivacyPolicyAvailable();

      const signInMethods = await fetchSignInMethodsForEmail(auth, email);

      if (signInMethods.length > 0) {
        throw new FirebaseError(
          "auth/email-already-in-use",
          "Este correo ya está registrado"
        );
      }

      await beginPrivacyConsent(noticeVersion);
      candidate = (await createUserWithEmailAndPassword(auth, email, password)).user;
      await completeConsent(candidate, noticeVersion, displayName);
    } catch (error) {
      if (candidate && currentAuthUid() === candidate.uid) {
        setConsentRecovery({ user: candidate, version: noticeVersion, displayName, error: consentError });
        throw new Error(consentError);
      }
      if (!currentAuthUid()) await clearUnboundConsent().catch(() => undefined);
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
    } finally {
      await releaseConsent(candidate?.uid);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    if (consentInFlight.current) return;
    consentInFlight.current = true;
    let candidate: User | undefined;
    try {
      setError(null);
      setUnverifiedEmail(null);

      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;
      candidate = user;
      const pending = await readPendingConsent(user.uid, !user.emailVerified, () => currentAuthUid() === user.uid)
        .catch(() => ({ version: null }));
      if (currentAuthUid() !== user.uid) throw new Error("Cambió la cuenta durante el inicio de sesión.");
      if (pending) {
        setUser(null);
        setConsentRecovery({ ...pending, user });
        return;
      }

      if (!user.emailVerified) {
        // The first link may have expired. Repeated sends are limited; an earlier email still works.
        await sendVerification(user).catch(() => undefined);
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
        setError("Esta cuenta está desactivada.");
      } else {
        setError(getErrorMessage(error));
      }
      throw error;
    } finally {
      await releaseConsent(candidate?.uid);
    }
  };

  const handleLogout = async () => {
    if (consentInFlight.current) return;
    try {
      await signOut(auth);
      void forgetGoogleAccount();
      setUser(null);
      setConsentRecovery(undefined);
      setUnverifiedEmail(null);
    } catch (error) {
      setError(getErrorMessage(error));
      // The confirmation dialog shows the failure and lets the person retry.
      throw error;
    }
  };

  useEffect(() => {
    if (googleAuthError) {
      setError(googleAuthError);
    }
  }, [googleAuthError]);

  const handleGoogleLogin = async (forceAccountPicker: boolean, noticeVersion: string) => {
    if (noticeVersion !== privacyNoticeVersion || consentInFlight.current || currentAuthUid()) return;
    consentInFlight.current = true;
    let candidate: User | undefined;
    try {
      setError(null);
      if (!googleAuthRequest) {
        setError(
          "No pudimos entrar con Google. Espera unos segundos e inténtalo de nuevo."
        );
        return;
      }
      await ensurePrivacyPolicyAvailable();
      await beginPrivacyConsent(noticeVersion);
      candidate = (await handleGoogleAuth(forceAccountPicker))?.user;
      if (candidate) await completeConsent(candidate, noticeVersion);
      else await clearUnboundConsent();
    } catch (error) {
      if (candidate && currentAuthUid() === candidate.uid) {
        setConsentRecovery({ user: candidate, version: noticeVersion, error: consentError });
        return;
      }
      if (!currentAuthUid()) await clearUnboundConsent().catch(() => undefined);
      setError(getErrorMessage(error));
    } finally {
      await releaseConsent(candidate?.uid);
    }
  };

  const handleResetPassword = async (email: string) => {
    try {
      setError(null);
      await sendPasswordReset(email);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : undefined;
      if (code === "auth/invalid-email" || code === "functions/invalid-argument") {
        setError("Revisa el correo: parece incompleto.");
      } else if (code === "auth/too-many-requests" || code === "functions/resource-exhausted") {
        setError("Pediste varios correos seguidos. Espera una hora e inténtalo de nuevo.");
      } else if (code === "auth/network-request-failed") {
        setError("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
      } else {
        setError("No pudimos enviar el correo. Inténtalo de nuevo.");
      }
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        workspaceStatus: workspace?.uid === uid ? workspace?.status ?? "loading" : "loading",
        retryWorkspace: () => {
          setWorkspace(undefined);
          setWorkspaceAttempt((attempt) => attempt + 1);
        },
        user,
        error,
        unverifiedEmail,
        handleLogin,
        handleRegister,
        handleLogout,
        handleGoogleLogin,
        handleResetPassword,
        privacyConsent: consentRecovery ? {
          user: consentRecovery.user,
          needsAuthorization: consentRecovery.version !== privacyNoticeVersion,
          busy: consentBusy,
          error: consentRecovery.error,
          retry: retryConsent,
        } : undefined,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
