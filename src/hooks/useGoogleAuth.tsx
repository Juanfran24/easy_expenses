import { useEffect, useState } from "react";
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import {
  GoogleAuthProvider,
  signInWithCredential,
  UserCredential,
} from "firebase/auth";
import { auth } from "../database";

// S-INS.2: reemplaza expo-auth-session/providers/google (ver diagnóstico de
// bloqueo en la ficha de S-INS.1, docs/SESIONES_POTENCIACION_EASY_EXPENSES.md)
// por el SDK nativo de Google (Credential Manager en Android), que verifica
// por paquete+SHA-1 sin pasar por el navegador. `webClientId` es el cliente
// tipo Web ya usado por Firebase para emitir el idToken — no el
// `androidClientId`, que solo sirve para identificar la app ante Play
// Services, no para el idToken que consume `signInWithCredential`.
const googleSignInFailed = "No pudimos entrar con Google. Revisa tu conexión e inténtalo de nuevo.";

export function useGoogleAuth() {
  const [userCredential, setUserCredential] = useState<UserCredential | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB!,
    });
    setIsConfigured(true);
  }, []);

  // `forceAccountPicker`: Credential Manager recuerda la última cuenta usada
  // en esta app y, si es la única, se auto-selecciona sin mostrar el picker
  // (confirmado en dispositivo real, S-INS.2) — conveniente para "Iniciar
  // sesión" (reentrada rápida), pero un problema real en "Registrarse": un
  // segundo familiar que use el mismo dispositivo terminaría metido en la
  // cuenta del primero sin poder elegir la suya. `signOut()` limpia esa
  // cuenta recordada para que el picker vuelva a aparecer.
  const handleGoogleAuth = async (forceAccountPicker?: boolean) => {
    try {
      if (forceAccountPicker) {
        try {
          await GoogleSignin.signOut();
        } catch {
          // No había sesión nativa previa que cerrar — no es un error real.
        }
      }
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        return;
      }

      const { idToken } = response.data;
      if (!idToken) {
        console.error("Google no devolvió un token de sesión válido");
        setError(googleSignInFailed);
        return;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      const userCred = await signInWithCredential(auth, credential);
      setUserCredential(userCred);
      return userCred;
    } catch (err) {
      if (
        isErrorWithCode(err) &&
        err.code === statusCodes.SIGN_IN_CANCELLED
      ) {
        return;
      }
      console.error("No se pudo entrar con Google:", err);
      setError(googleSignInFailed);
    }
  };

  // Al cerrar sesión: sin esto, el siguiente «Continuar con Google» entraría con
  // la misma cuenta sin preguntar. Si falla, la sesión de la app ya está cerrada.
  const forgetGoogleAccount = async () => {
    try {
      await GoogleSignin.signOut();
    } catch {
      // Nada que deshacer.
    }
  };

  return {
    handleGoogleAuth,
    forgetGoogleAccount,
    userCredential,
    error,
    // `AuthProvider` lo usa como señal de "listo para intentar el login" (ver
    // handleGoogleLogin) — con expo-auth-session era el objeto `request` de
    // useIdTokenAuthRequest; aquí, `configure()` es síncrono y solo hace
    // falta esperar a que el efecto de montaje lo haya llamado una vez.
    request: isConfigured,
  };
}
