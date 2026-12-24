import React, { useRef, useState } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AuthStackParamList } from "@/src/navigation/auth";
import { TextField } from "@/src/components/TextField";
import { AppButton } from "@/src/components/AppButton";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { AuthLink, AuthMessage, AuthShell, authColors, authStyles } from "../AuthShell";

export default function ResetPassword() {
  const navigation = useAuthNavigation();
  const route = useRoute<RouteProp<AuthStackParamList, "ResetPassword">>();
  const { handleResetPassword, error: contextError } = useAuth();
  const [email, setEmail] = useState(route.params?.email ?? "");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const discard = useDiscardChanges(navigation, [email], !sent);
  const notifySuccess = useSuccessNotice();
  const reset = async () => {
    if (submitting.current) return;
    setAttempted(true); setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) { setError("Escribe el correo de tu cuenta."); return; }
    submitting.current = true; setBusy(true);
    try { await handleResetPassword(trimmedEmail); setSent(true); notifySuccess("Solicitud de recuperación enviada"); }
    catch { /* AuthProvider retains its mapped recovery error. */ }
    finally { submitting.current = false; setBusy(false); }
  };
  return <AuthShell title={sent ? "Revisa tu bandeja." : "Recupera el acceso."} description={sent ? "El siguiente paso está en tu correo electrónico." : "Te ayudamos a crear una nueva contraseña para volver a tu cuenta."} onBack={() => navigation.goBack()}>
    {discard.dialog}
    {sent ? <View style={authStyles.confirmation}>
      <View style={authStyles.confirmationIcon}><Feather name="mail" size={24} color={authColors.brandText} /></View>
      <Typography.TitleSmall>Solicitud enviada</Typography.TitleSmall>
      <Typography.BodyMedium styles={authStyles.secondary}>Si hay una cuenta asociada a este correo, recibirás un enlace para cambiar tu contraseña:</Typography.BodyMedium>
      <Typography.BodyLarge styles={authStyles.email}>{email.trim()}</Typography.BodyLarge>
      <Typography.BodyMedium styles={authStyles.secondary}>Revisa también la carpeta de spam. Cuando hayas cambiado la contraseña, vuelve para iniciar sesión.</Typography.BodyMedium>
      <AppButton title="Volver a iniciar sesión" onPress={() => navigation.navigate("Login")} />
      <AuthLink label="Usar otro correo" onPress={() => { setSent(false); setAttempted(false); setError(null); }} />
    </View> : <>
      <TextField label="Correo electrónico" placeholder="tu@correo.com" type="email" autoComplete="email" autoCapitalize="none" value={email} onChangeText={setEmail} disabled={busy} />
      {error || (attempted && contextError) ? <AuthMessage error>{error || contextError}</AuthMessage> : null}
      <AppButton title="Enviar enlace de recuperación" onPress={reset} loading={busy} />
      <AuthLink label="Volver a iniciar sesión" onPress={() => navigation.navigate("Login")} disabled={busy} />
    </>}
  </AuthShell>;
}
