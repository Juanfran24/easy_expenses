import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  signInWithCredential,
  UserCredential,
} from "firebase/auth";
import { auth } from "../database";

WebBrowser.maybeCompleteAuthSession();

export function useGoogleAuth() {
  const [userCredential, setUserCredential] = useState<UserCredential | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  // S-INS.1, BLOQUEADO tras probar en dispositivo real (ver ficha de la
  // sesión en docs/SESIONES_POTENCIACION_EASY_EXPENSES.md): esta librería
  // (expo-auth-session/providers/google, marcada @deprecated por el propio
  // Expo) implementa el flujo de Google vía navegador/redirect, y ese
  // enfoque ya no es viable bajo las políticas actuales de OAuth de Google:
  //
  // - Con `androidClientId`: Google devuelve "Error 400: invalid_request —
  //   Easy expenses app's request is invalid". Los clientes OAuth tipo
  //   Android están validados por paquete+SHA-1 para el SDK nativo de
  //   Google (Credential Manager), no para peticiones de navegador.
  // - Con `clientId` (Web) + `redirectUri` custom (`myapp://`): Google
  //   devuelve "Authorization Error — doesn't comply with Google's OAuth
  //   2.0 policy for keeping apps secure" (detalle: "redirect_uri=myapp://
  //   flowName=GeneralOAuthFlow"). Los clientes tipo Web solo aceptan URIs
  //   de redirect https:// registradas explícitamente, nunca un esquema
  //   personalizado de app nativa.
  //
  // El puente que hacía viable esta segunda opción (el proxy `auth.expo.io`
  // de Expo, que traducía un redirect https:// real al esquema de la app)
  // fue descontinuado por Expo. No hay ajuste de configuración que resuelva
  // esto — la librería completa quedó inviable para apps nativas standalone.
  // La solución real es migrar a un SDK nativo de Google Sign-In (p. ej.
  // `@react-native-google-signin/google-signin`, que sí usa el cliente
  // Android por paquete+SHA-1 sin pasar por el navegador) — requiere nueva
  // dependencia nativa, plugin de config y un rebuild nativo completo, así
  // que queda fuera de esta sesión. Se deja `androidClientId` (no el web)
  // porque es el que corresponde a ese futuro SDK nativo.
  const redirectUri = AuthSession.makeRedirectUri();

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID!,
    redirectUri,
  });

  useEffect(() => {
    if (response?.type === "success") {
      const { id_token } = response.params;

      const credential = GoogleAuthProvider.credential(id_token);

      signInWithCredential(auth, credential)
        .then((userCred) => {
          setUserCredential(userCred);
        })
        .catch((err) => {
          setError(err.message);
        });
    }
  }, [response]);

  const handleGoogleAuth = () => {
    return promptAsync();
  };

  return {
    handleGoogleAuth,
    userCredential,
    error,
    request,
  };
}
