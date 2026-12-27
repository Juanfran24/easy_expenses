import React, { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import { z } from "zod";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { useDiscardOnLeave } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { KeyboardFormScroll } from "@/src/components/KeyboardForm";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { manageHouseholdMembership } from "@/src/data/firebase/repositories/householdMembershipRepository";
import { auth } from "@/src/database";
import { Navigation } from "@/src/utils";
import { rememberHouseholdRejoin } from "@/src/features/spaces/hooks/useUserSpaces";

// El código puede llegar solo o dentro del mensaje con el que se comparte.
const codeSchema = z.string().transform((text) => text.split(/\s+/).find((word) => /^[A-Za-z0-9_-]{32}$/.test(word)))
  .pipe(z.string());

export function JoinHousehold({ user }: { user: User }) {
  const client = useQueryClient();
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const discard = useDiscardOnLeave(Navigation(), code !== "");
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
        ? "Para usarlo, toca el nombre del espacio en Inicio."
        : "Ya perteneces a este espacio.");
      setCode("");
      setOpen(false);
      if (result.kind === "joined") notifySuccess("Te uniste al espacio");
    } catch (failure) {
      if (auth.currentUser !== user) return;
      const unavailable = failure instanceof FirebaseError
        && ["functions/failed-precondition", "functions/invalid-argument"].includes(failure.code);
      setError(unavailable
        ? "Este código ya no está disponible. Pide una invitación nueva."
        : "No pudimos unirte al espacio. Inténtalo otra vez con el mismo código.");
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
    <AppButton title="Unirme a un espacio" variant="secondary" onPress={() => { setOpen(true); setMessage(undefined); }} />
    <BottomSheet visible={open} title="Unirme a un espacio" onClose={() => discard.request(close)} dismissible={!busy} keyboardAware>
      {discard.dialog}
      {open ? <KeyboardFormScroll contentContainerStyle={styles.sheet}>
        <Typography.BodyMedium>Usa el código que te compartió la persona que administra el espacio.</Typography.BodyMedium>
        <TextField label="Código de invitación" value={code} onChangeText={(value) => { setCode(value); setError(undefined); }}
          autoCapitalize="none" autoCorrect={false} errorText={error} disabled={busy} />
        <AppButton title="Unirme" loading={busy} onPress={accept} />
        <AppButton title="Cancelar" variant="secondary" disabled={busy} onPress={() => discard.request(close)} />
      </KeyboardFormScroll> : null}
    </BottomSheet>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sheet: { gap: 12, padding: 16 },
});
