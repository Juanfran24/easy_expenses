import React, { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import { AppButton } from "@/src/components/AppButton";
import Typography from "@/src/components/Typography";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import {
  hasSpaceRefFromServer,
  manageHouseholdMembership,
  type HouseholdTransferRequest,
  type HouseholdMembershipResult,
} from "@/src/data/firebase/repositories/householdMembershipRepository";
import { auth } from "@/src/database";
import { rememberHouseholdExit, type UserSpace } from "@/src/features/spaces/hooks/useUserSpaces";
import { useStore } from "@/src/store";

interface Props {
  entry: UserSpace;
  uid: string;
  personalSpaceId: string | null;
}

type Candidate = Extract<HouseholdMembershipResult, { kind: "candidate" }>;

export function HouseholdMembershipActions({ entry, uid, personalSpaceId }: Props) {
  const client = useQueryClient();
  const spaceId = entry.space.id;
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState<Candidate>();
  const [confirmExit, setConfirmExit] = useState(false);
  const [message, setMessage] = useState<string>();
  const isOwner = entry.role === "owner";
  const listKey = queryKeys.spaces(uid);

  function switchToPersonalIfActive() {
    const store = useStore.getState();
    if (store.activeSpaceId === spaceId) store.setActiveSpaceId(personalSpaceId);
  }

  async function finishExit(session: User) {
    rememberHouseholdExit(session, spaceId);
    await client.cancelQueries({ queryKey: listKey, exact: true });
    if (auth.currentUser !== session) return;
    switchToPersonalIfActive();
    client.setQueryData<UserSpace[]>(listKey, (spaces) => spaces?.filter(({ space }) => space.id !== spaceId));
    client.removeQueries({ queryKey: ["space", spaceId] });
    setConfirmExit(false);
    void client.invalidateQueries({ queryKey: listKey, exact: true });
  }

  async function execute(input: HouseholdTransferRequest) {
    const session = auth.currentUser;
    if (pending.current || session?.uid !== uid) return;
    pending.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await manageHouseholdMembership(input);
      if (auth.currentUser !== session) return;
      if (result.kind === "candidate") {
        setCandidate(result);
        if (input.action === "transfer") setMessage("Cambió el miembro con más antigüedad. Confirma el nuevo candidato.");
        return;
      }
      if (result.kind === "no-successor") {
        setCandidate(undefined);
        setMessage("No hay otro miembro activo a quien transferir la propiedad.");
        return;
      }
      if (result.kind === "left") {
        await finishExit(session);
        return;
      }
      if (result.kind !== "transferred") throw new Error("Respuesta de transferencia inesperada.");

      await client.cancelQueries({ queryKey: listKey, exact: true });
      if (auth.currentUser !== session) return;
      client.setQueryData<UserSpace[]>(listKey, (spaces) => spaces?.map((space) => space.space.id === spaceId
        ? { role: "editor", space: { ...space.space, ownerId: result.ownerId } }
        : space));
      setCandidate(undefined);
      setMessage("Propiedad transferida. Ya puedes salir de este espacio.");
      void client.invalidateQueries({ queryKey: listKey, exact: true });
    } catch {
      if (auth.currentUser !== session) return;
      if (input.action === "leave") {
        const stillMember = await hasSpaceRefFromServer(uid, spaceId).catch(() => undefined);
        if (auth.currentUser !== session) return;
        if (stillMember === false) {
          await finishExit(session);
          return;
        }
        // If the response and verification were both lost, do not leave an
        // unresolved space selected when the list refreshes on reconnect.
        if (stillMember === undefined) switchToPersonalIfActive();
      }
      setCandidate(undefined);
      setConfirmExit(false);
      setMessage("No pudimos confirmar el cambio. Vuelve a consultar el espacio e inténtalo de nuevo.");
      void client.invalidateQueries({ queryKey: listKey, exact: true });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  let actions;
  if (isOwner && candidate) {
    actions = <>
      <Typography.BodyMedium>El miembro activo con más antigüedad pasará a administrar el espacio:</Typography.BodyMedium>
      <Typography.LabelLarge>{candidate.name}</Typography.LabelLarge>
      <AppButton title="Confirmar transferencia" loading={busy} onPress={() => execute({ action: "transfer", spaceId, successorUid: candidate.uid })} />
      <AppButton variant="secondary" title="Cancelar" disabled={busy} onPress={() => setCandidate(undefined)} />
    </>;
  } else if (isOwner) {
    actions = <AppButton variant="secondary" title="Transferir propiedad" loading={busy} onPress={() => execute({ action: "preview", spaceId })} />;
  } else if (confirmExit) {
    actions = <>
      <Typography.BodyMedium>Perderás el acceso a este espacio. Su historial se conservará para los demás miembros.</Typography.BodyMedium>
      <AppButton title="Confirmar salida" loading={busy} onPress={() => execute({ action: "leave", spaceId })} />
      <AppButton variant="secondary" title="Cancelar" disabled={busy} onPress={() => setConfirmExit(false)} />
    </>;
  } else {
    actions = <AppButton variant="secondary" title="Salir de este espacio" onPress={() => setConfirmExit(true)} />;
  }

  return <View style={styles.actions}>
    {message ? <Typography.Caption accessibilityLiveRegion="polite">{message}</Typography.Caption> : null}
    {actions}
  </View>;
}

const styles = StyleSheet.create({ actions: { gap: 8 } });
