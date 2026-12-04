import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import { z } from "zod";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { useDiscardConfirmation } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { KeyboardFormScroll } from "@/src/components/KeyboardForm";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { manageHouseholdMembership } from "@/src/data/firebase/repositories/householdMembershipRepository";
import { auth } from "@/src/database";
import { rememberHouseholdRejoin } from "@/src/features/spaces/hooks/useUserSpaces";
import { darkTheme } from "@/src/shared/theme/semantic";

const codeSchema = z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/);
const { colors } = darkTheme;

export function JoinHousehold({ user }: { user: User }) {
  const client = useQueryClient();
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const discard = useDiscardConfirmation(code !== "");
  const notifySuccess = useSuccessNotice();

  async function accept() {
    if (pending.current || auth.currentUser !== user) return;
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) {
      setError("Pega el código completo de la invitación.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await manageHouseholdMembership({ action: "acceptInvite", code: parsed.data });
      if (auth.currentUser !== user) return;
      if (result.kind !== "joined" && result.kind !== "already-member") throw new Error("Respuesta de invitación inesperada.");
      const queryKey = queryKeys.spaces(user.uid);
      await client.cancelQueries({ queryKey, exact: true });
      if (auth.currentUser !== user) return;
      rememberHouseholdRejoin(user, result.spaceId);
      void client.invalidateQueries({ queryKey, exact: true });
      setMessage(result.kind === "joined"
        ? "Ya puedes elegir el Hogar en el selector de espacios."
        : "Ya perteneces a este Hogar.");
      setCode("");
      setOpen(false);
      if (result.kind === "joined") notifySuccess("Te uniste al Hogar");
    } catch (failure) {
      if (auth.currentUser !== user) return;
      const unavailable = failure instanceof FirebaseError
        && ["functions/failed-precondition", "functions/invalid-argument"].includes(failure.code);
      setError(unavailable
        ? "Este código ya no está disponible. Pide una invitación nueva."
        : "No pudimos confirmar el ingreso. Puedes volver a intentar con el mismo código.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function close() {
    setCode("");
    setError(undefined);
    setOpen(false);
  }

  return <View style={styles.section}>
    {message ? <Typography.Caption accessibilityLiveRegion="polite">{message}</Typography.Caption> : null}
    <Pressable accessibilityRole="button" onPress={() => { setOpen(true); setMessage(undefined); }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Feather name="log-in" size={22} color={colors.brandPrimary} importantForAccessibility="no" />
      <View style={styles.copy}>
        <Typography.LabelLarge>Unirme a un Hogar</Typography.LabelLarge>
        <Typography.Caption styles={styles.muted}>Ingresa el código que te enviaron</Typography.Caption>
      </View>
      <Feather name="chevron-right" size={18} color={colors.textMuted} importantForAccessibility="no" />
    </Pressable>
    <BottomSheet visible={open} title="Unirme a un Hogar" onClose={() => discard.request(close)} dismissible={!busy} keyboardAware>
      {discard.dialog}
      {open ? <KeyboardFormScroll contentContainerStyle={styles.sheet}>
        <TextField label="Código de invitación" value={code} onChangeText={(value) => { setCode(value); setError(undefined); }}
          autoCapitalize="none" autoCorrect={false} errorText={error} disabled={busy} />
        <AppButton title="Aceptar invitación" loading={busy} onPress={accept} />
      </KeyboardFormScroll> : null}
    </BottomSheet>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 12, padding: 12, borderRadius: 18, backgroundColor: colors.surfaceCard },
  sheet: { gap: 12, padding: 16 },
  copy: { flex: 1, gap: 4 },
  muted: { color: colors.textMuted },
  pressed: { opacity: 0.7 },
});
