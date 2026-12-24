import React, { useRef, useState } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { FirebaseError } from "firebase/app";
import { TextField } from "@/src/components/TextField";
import { AppButton } from "@/src/components/AppButton";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { PrivacyNotice, PrivacyNoticeDialog, TermsNotice } from "@/src/features/privacy-consent/PrivacyNotice";
import { privacyNoticeVersion, privacyPolicyUnavailable, privacyPolicyUrl } from "@/src/features/privacy-consent/notice";
import { AuthLink, AuthMessage, AuthShell, GoogleButton, authColors, authStyles } from "../AuthShell";

export default function Register() {
  const navigation = useAuthNavigation();
  const { handleRegister, handleGoogleLogin, error: contextError } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmationError, setConfirmationError] = useState<string>();
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [policyLinkError, setPolicyLinkError] = useState(false);
  const [googleNotice, setGoogleNotice] = useState(false);
  const submitting = useRef(false);
  const discard = useDiscardChanges(navigation, [username, email, password, confirmPassword], !verificationSent);
  const notifySuccess = useSuccessNotice();
  const goToLogin = () => navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  const onRegister = async () => {
    if (submitting.current || !authorized || policyLinkError || !privacyPolicyUrl()) return;
    setError(null); setConfirmationError(undefined); setAttempted(true);
    if (!username.trim()) { setError("Escribe tu nombre para continuar."); return; }
    if (!email.trim()) { setError("Escribe tu correo electrónico."); return; }
    if (!password.trim()) { setError("Elige una contraseña para tu cuenta."); return; }
    if (password !== confirmPassword) { setConfirmationError("Las contraseñas no coinciden."); return; }
    submitting.current = true; setBusy("email");
    try { await handleRegister(email.trim(), password, username, privacyNoticeVersion); setVerificationSent(true); notifySuccess("Registro completado. Revisa tu correo."); }
    catch (err) {
      const code = err instanceof FirebaseError ? err.code : undefined;
      const message = err instanceof Error ? err.message : "";
      if (message === privacyPolicyUnavailable) setError(message);
      else if (code === "auth/email-already-in-use" || message.includes("ya está registrado")) setError("Este correo ya está registrado. Puedes iniciar sesión o recuperar tu contraseña.");
      else if (code === "auth/weak-password") setError("La contraseña debe tener al menos 6 caracteres.");
      else if (code === "auth/invalid-email") setError("Revisa el formato de tu correo electrónico.");
      else if (code === "auth/network-request-failed") setError("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
      else setError("No pudimos crear tu cuenta. Inténtalo de nuevo.");
    } finally { submitting.current = false; setBusy(null); }
  };
  const google = async () => { if (submitting.current || !privacyPolicyUrl()) return; setGoogleNotice(false); submitting.current = true; setBusy("google"); setAttempted(true); setError(null); try { await handleGoogleLogin(true, privacyNoticeVersion); } catch { setError("No pudimos conectar con Google. Inténtalo de nuevo."); } finally { submitting.current = false; setBusy(null); } };
  return <AuthShell title={verificationSent ? "Un paso más y estás dentro." : "Empieza a tenerlo claro."} description={verificationSent ? "Verifica tu correo para activar el acceso a tu cuenta." : "Crea tu cuenta y dale un lugar a tus ingresos, gastos y metas."} onBack={() => verificationSent ? goToLogin() : navigation.goBack()}>
    {discard.dialog}
    {verificationSent ? <View style={authStyles.confirmation}>
      <View style={authStyles.confirmationIcon}><Feather name="mail" size={24} color={authColors.brandText} /></View>
      <Typography.TitleSmall>Revisa tu correo</Typography.TitleSmall>
      <Typography.BodyMedium styles={authStyles.secondary}>Enviamos un enlace de verificación a:</Typography.BodyMedium>
      <Typography.BodyLarge styles={authStyles.email}>{email.trim()}</Typography.BodyLarge>
      <Typography.BodyMedium styles={authStyles.secondary}>Abre el enlace y después vuelve para iniciar sesión. Si no lo encuentras, revisa la carpeta de spam.</Typography.BodyMedium>
      <AppButton title="Ir a iniciar sesión" onPress={goToLogin} />
    </View> : <>
      <View style={authStyles.fields}>
        <TextField label="Tu nombre" placeholder="Cómo quieres que te llamemos" autoComplete="name" value={username} onChangeText={setUsername} disabled={!!busy} />
        <TextField label="Correo electrónico" placeholder="tu@correo.com" type="email" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} disabled={!!busy} />
        <TextField label="Contraseña" placeholder="Crea una contraseña" type="password" autoCapitalize="none" autoComplete="new-password" helperText="Al menos 6 caracteres. Puedes pegar una contraseña de tu gestor." value={password} onChangeText={setPassword} disabled={!!busy} />
        <TextField label="Repite la contraseña" placeholder="Confirma tu contraseña" type="password" autoCapitalize="none" autoComplete="new-password" value={confirmPassword} onChangeText={(value) => { setConfirmPassword(value); setConfirmationError(undefined); }} errorText={confirmationError} disabled={!!busy} />
        {error || (attempted && contextError) ? <AuthMessage error>{error || contextError}</AuthMessage> : null}
      </View>
      <PrivacyNotice checked={authorized} onToggle={() => setAuthorized((value) => !value)}
        disabled={!!busy} onLinkError={setPolicyLinkError} />
      <TermsNotice />
      <AppButton title="Crear cuenta" onPress={onRegister} loading={busy === "email"} disabled={busy === "google" || !authorized || policyLinkError} />
      <GoogleButton onPress={() => setGoogleNotice(true)} loading={busy === "google"} disabled={!!busy} />
      {googleNotice ? <PrivacyNoticeDialog onCancel={() => setGoogleNotice(false)} onAuthorize={google} /> : null}
      <AuthLink prompt="¿Ya tienes cuenta?" label="Iniciar sesión" onPress={() => navigation.navigate("Login")} disabled={!!busy} />
    </>}
  </AuthShell>;
}
