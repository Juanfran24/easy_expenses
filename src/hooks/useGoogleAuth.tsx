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

  const handleGoogleAuth = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        return;
      }

      const { idToken } = response.data;
      if (!idToken) {
        setError("Google no devolvió un token de sesión válido");
        return;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      const userCred = await signInWithCredential(auth, credential);
      setUserCredential(userCred);
    } catch (err) {
      if (
        isErrorWithCode(err) &&
        err.code === statusCodes.SIGN_IN_CANCELLED
      ) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Error al iniciar sesión con Google"
      );
    }
  };

  return {
    handleGoogleAuth,
    userCredential,
    error,
    // `AuthProvider` lo usa como señal de "listo para intentar el login" (ver
    // handleGoogleLogin) — con expo-auth-session era el objeto `request` de
    // useIdTokenAuthRequest; aquí, `configure()` es síncrono y solo hace
    // falta esperar a que el efecto de montaje lo haya llamado una vez.
    request: isConfigured,
  };
}
