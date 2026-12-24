import React, { useRef, useState } from "react";
import { View } from "react-native";
import { FirebaseError } from "firebase/app";
import { TextField } from "@/src/components/TextField";
import { AppButton } from "@/src/components/AppButton";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { PrivacyNoticeDialog } from "@/src/features/privacy-consent/PrivacyNotice";
import { privacyNoticeVersion, privacyPolicyUrl } from "@/src/features/privacy-consent/notice";
import { AuthLink, AuthMessage, AuthShell, GoogleButton, authStyles } from "../AuthShell";

export default function Login() {
  const navigation = useAuthNavigation();
  const { handleLogin, handleGoogleLogin, unverifiedEmail, error: contextError } = useAuth();
  const [email, setEmail] = useState(unverifiedEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [googleNotice, setGoogleNotice] = useState(false);
  const submitting = useRef(false);
  const discard = useDiscardChanges(navigation, [email, password]);
  const notifySuccess = useSuccessNotice();
  const onLogin = async () => {
    if (submitting.current) return;
    setAttempted(true); setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) { setError("Escribe tu correo y contraseña para continuar."); return; }
    submitting.current = true; setBusy("email");
    try { await handleLogin(trimmedEmail, password); notifySuccess("Sesión iniciada"); }
    catch (err) {
      const code = err instanceof FirebaseError ? err.code : undefined;
      const message = err instanceof Error ? err.message : "";
      if (code === "auth/email-not-verified" || message.includes("email-not-verified") || message.includes("verifica tu correo")) setError("Falta confirmar tu correo. Abre el enlace que te enviamos.");
      else if (code === "auth/invalid-email" || message.includes("auth/invalid-email")) setError("Revisa el formato de tu correo electrónico.");
      else if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(code ?? "")) setError("El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.");
      else if (code === "auth/too-many-requests") setError("Hiciste muchos intentos. Espera unos minutos o crea una contraseña nueva.");
      else if (code === "auth/user-disabled") setError("Esta cuenta está desactivada.");
      else if (code === "auth/network-request-failed") setError("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
      else setError("No pudimos iniciar sesión. Inténtalo de nuevo.");
    } finally { submitting.current = false; setBusy(null); }
  };
  const google = async () => { if (submitting.current || !privacyPolicyUrl()) return; setGoogleNotice(false); submitting.current = true; setBusy("google"); setAttempted(true); setError(null); try { await handleGoogleLogin(false, privacyNoticeVersion); } catch { setError("No pudimos entrar con Google. Revisa tu conexión e inténtalo de nuevo."); } finally { submitting.current = false; setBusy(null); } };
  return <AuthShell title="Qué bueno verte de nuevo." description="Entra para consultar tus cuentas y seguir con tus planes." onBack={() => navigation.canGoBack() ? navigation.goBack() : discard.request(() => { discard.markSaved([unverifiedEmail ?? "", ""]); setEmail(unverifiedEmail ?? ""); setPassword(""); navigation.navigate("Landing"); })}>
    {discard.dialog}
    {unverifiedEmail ? <AuthMessage>{`Abre el enlace que enviamos a ${unverifiedEmail} y vuelve para iniciar sesión.`}</AuthMessage> : null}
    <View style={authStyles.fields}>
      <TextField label="Correo electrónico" placeholder="tu@correo.com" type="email" autoComplete="email" autoCapitalize="none" value={email} onChangeText={setEmail} disabled={!!busy} />
      <TextField label="Contraseña" placeholder="Tu contraseña" type="password" autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={setPassword} disabled={!!busy} />
      <AuthLink label="¿Olvidaste tu contraseña?" onPress={() => navigation.navigate("ResetPassword", { email: email.trim() })} disabled={!!busy} />
      {error || (attempted && contextError) ? <AuthMessage error>{error || contextError}</AuthMessage> : null}
    </View>
    <AppButton title="Iniciar sesión" onPress={onLogin} loading={busy === "email"} disabled={busy === "google"} />
    <GoogleButton onPress={() => setGoogleNotice(true)} loading={busy === "google"} disabled={!!busy} />
    {googleNotice ? <PrivacyNoticeDialog onCancel={() => setGoogleNotice(false)} onAuthorize={google} /> : null}
    <AuthLink prompt="¿Primera vez aquí?" label="Crear cuenta" onPress={() => navigation.navigate("Register")} disabled={!!busy} />
  </AuthShell>;
}
