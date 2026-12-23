import { APP_NAME } from "@/src/config/brand";
import React, { useRef, useState } from "react";
import { formatDayTime } from "@/src/utils/dateFormat";
import { Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { useDiscardOnLeave } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { SuccessNoticeHost, useSuccessNotice } from "@/src/components/SuccessNotice";
import Typography from "@/src/components/Typography";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import {
  manageHouseholdMembership, type HouseholdGuestRole, type HouseholdMember,
  type HouseholdMembershipRequest, type HouseholdMembershipResult,
} from "@/src/data/firebase/repositories/householdMembershipRepository";
import { auth } from "@/src/database";
import { Navigation } from "@/src/utils";
import type { UserSpace } from "@/src/features/spaces/hooks/useUserSpaces";

import { darkTheme } from "@/src/shared/theme/semantic";

export const roleLabel = { owner: "Propietario", editor: "Editor", viewer: "Lector" };
const { colors } = darkTheme;
const guestRoles = [
  { role: "viewer", description: "Puede consultar. No puede editar." },
  { role: "editor", description: "Puede consultar y registrar movimientos." },
] as const;
type CreatedInvite = Extract<HouseholdMembershipResult, { kind: "invite-created" }>;
type Selection = { member: HouseholdMember; action: "changeRole" | "removeMember" };

function OwnerInvitations({ user, spaceId }: { user: User; spaceId: string }) {
  const client = useQueryClient();
  const key = queryKeys.householdInvites(spaceId, user.uid);
  const [created, setCreated] = useState<CreatedInvite>();
  const [role, setRole] = useState<HouseholdGuestRole>("viewer");
  const [panel, setPanel] = useState<"create" | "manage">();
  const notifySuccess = useSuccessNotice();
  const [busy, setBusy] = useState(false);
  const dirty = panel === "create" && !created && role !== "viewer";
  // The code is shown only once, so leaving the screen also asks while it is
  // being created or on view. Closing the sheet by hand asks only for edits.
  const discard = useDiscardOnLeave(Navigation(), dirty || busy || !!created);
  const requestClose = () => (dirty ? discard.request(closePanel) : closePanel());
  const [message, setMessage] = useState<string>();
  const pending = useRef(false);
  const invites = useQuery({
    queryKey: key,
    enabled: panel === "manage",
    retry: false,
    queryFn: async () => {
      const result = await manageHouseholdMembership({ action: "listInvites", spaceId });
      if (result.kind !== "invites") throw new Error("Respuesta de invitaciones inesperada.");
      return result.invites;
    },
  });

  async function perform(input: Extract<HouseholdMembershipRequest, { action: "createInvite" | "revokeInvite" }>) {
    if (pending.current || auth.currentUser !== user) return;
    pending.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await manageHouseholdMembership(input);
      if (auth.currentUser !== user) return;
      if (result.kind === "invite-created") {
        setCreated(result);
        notifySuccess("Invitación creada");
      }
      else if (result.kind === "invite-revoked" && input.action === "revokeInvite") {
        setMessage("Invitación revocada.");
      } else throw new Error("Respuesta de gestión de invitación inesperada.");
    } catch {
      if (auth.currentUser === user) setMessage("No pudimos confirmar el cambio. Revisa las invitaciones pendientes.");
    } finally {
      if (auth.currentUser === user) void client.invalidateQueries({ queryKey: key, exact: true });
      pending.current = false;
      setBusy(false);
    }
  }

  async function shareCode(invite: CreatedInvite) {
    if (auth.currentUser !== user) return;
    try {
      await Share.share({ message: `Usa este código en ${APP_NAME} → Configuración → Espacios → Unirme a un espacio:\n${invite.code}` });
    } catch {
      if (auth.currentUser === user) setMessage("No pudimos abrir las opciones para compartir.");
    }
  }

  function closePanel() {
    setPanel(undefined);
    setCreated(undefined);
    setRole("viewer");
    setMessage(undefined);
  }

  return (
    <View style={styles.section}>
      <AppButton title="Invitar a alguien" onPress={() => setPanel("create")} />
      <Typography.LabelMedium accessibilityRole="header">Administración</Typography.LabelMedium>
      <AppButton title="Gestionar invitaciones" variant="secondary" onPress={() => setPanel("manage")} />
      <BottomSheet visible={panel !== undefined} title={panel === "manage" ? "Gestionar invitaciones" : "Invitar a alguien"}
        onClose={requestClose} dismissible={!busy} overlay={<SuccessNoticeHost />}>
        {discard.dialog}
        {panel ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheet}>
          {panel === "create" ? (
            created ? <>
              <Typography.BodyMedium>Este código solo se muestra aquí. Compártelo antes de cerrar.</Typography.BodyMedium>
              <Typography.LabelLarge selectable styles={styles.code}>{created.code}</Typography.LabelLarge>
              <AppButton title="Compartir código" onPress={() => shareCode(created)} />
            </> : <>
              <Typography.BodyMedium>Elige qué podrá hacer esta persona en el espacio.</Typography.BodyMedium>
              <View style={styles.group} accessibilityRole="radiogroup">
                {guestRoles.map((option) => (
                  <Pressable key={option.role} accessibilityRole="radio"
                    accessibilityState={{ checked: role === option.role, disabled: busy }} disabled={busy}
                    onPress={() => setRole(option.role)} style={({ pressed }) => [styles.row, role === option.role && styles.selected, pressed && styles.pressed]}>
                    <View style={styles.copy}>
                      <Typography.LabelLarge>{roleLabel[option.role]}</Typography.LabelLarge>
                      <Typography.Caption styles={styles.muted}>{option.description}</Typography.Caption>
                    </View>
                    {role === option.role ? <Feather name="check" size={20} color={colors.brandPrimary} importantForAccessibility="no" /> : null}
                  </Pressable>
                ))}
              </View>
              <AppButton title="Crear invitación" loading={busy} onPress={() => perform({ action: "createInvite", spaceId, role })} />
            </>
          ) : <>
            {invites.isPending ? <Typography.Caption>Cargando invitaciones…</Typography.Caption> : null}
            {invites.isError ? <AppButton title="Reintentar lista de invitaciones" variant="text" onPress={() => void invites.refetch()} /> : null}
            {invites.isSuccess && invites.data.length === 0 ? <Typography.Caption>No hay invitaciones pendientes.</Typography.Caption> : null}
            {invites.isSuccess ? invites.data.map((invite) => <View key={invite.inviteId} style={styles.inviteRow}>
              <Typography.BodyMedium>{`${roleLabel[invite.role]} · vence ${formatDayTime(new Date(invite.expiresAt))}`}</Typography.BodyMedium>
              <AppButton title="Revocar invitación" variant="text" disabled={busy}
                accessibilityLabel={`Revocar invitación de ${roleLabel[invite.role]} que vence ${formatDayTime(new Date(invite.expiresAt))}`}
                onPress={() => perform({ action: "revokeInvite", spaceId, inviteId: invite.inviteId })} />
            </View>) : null}
          </>}
          {panel === "create" ? <Typography.Caption styles={styles.muted}>
            {created ? `Un solo uso · Vence ${formatDayTime(new Date(created.expiresAt))}` : "El código se puede usar una vez y vence en 7 días."}
          </Typography.Caption> : null}
          {message ? <Typography.Caption accessibilityLiveRegion="polite">{message}</Typography.Caption> : null}
        </ScrollView> : null}
      </BottomSheet>
    </View>
  );
}

function MemberList({ user, entry }: { user: User; entry: UserSpace }) {
  const spaceId = entry.space.id;
  const isOwner = entry.role === "owner";
  const client = useQueryClient();
  const key = queryKeys.householdMembers(spaceId, user.uid);
  const [selection, setSelection] = useState<Selection>();
  const [openMember, setOpenMember] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const members = useQuery({
    queryKey: key,
    retry: false,
    queryFn: async () => {
      const result = await manageHouseholdMembership({ action: "listMembers", spaceId });
      if (result.kind !== "members") throw new Error("Respuesta de miembros inesperada.");
      return result.members;
    },
  });

  async function confirm() {
    if (pending.current || !isOwner || !selection || auth.currentUser !== user) return;
    const { member, action } = selection;
    if (member.role === "owner") return;
    const fields = { spaceId, memberUid: member.uid, expected: { role: member.role, joinedAt: member.joinedAt, version: member.version } };
    pending.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await manageHouseholdMembership(action === "removeMember" ? { action, ...fields } : {
        action, ...fields, role: member.role === "editor" ? "viewer" : "editor",
      });
      if (auth.currentUser !== user) return;
      if (result.kind !== "member-removed" && result.kind !== "role-changed") throw new Error("Respuesta de miembro inesperada.");
      setMessage(result.kind === "member-removed" ? "Miembro retirado." : "Rol actualizado.");
    } catch {
      if (auth.currentUser === user) setMessage("No pudimos confirmar el cambio. Revisa la lista antes de volver a confirmar.");
    } finally {
      if (auth.currentUser === user) void client.invalidateQueries({ queryKey: key, exact: true });
      pending.current = false;
      setSelection(undefined);
      setBusy(false);
    }
  }

  const removal = selection?.action === "removeMember";
  const selected = selection?.member;
  return <View style={styles.section}>
    <Typography.LabelMedium accessibilityRole="header">
      {members.isSuccess ? `Miembros · ${members.data.length}` : "Miembros"}
    </Typography.LabelMedium>
    {members.isPending ? <Typography.Caption>Cargando miembros…</Typography.Caption> : null}
    {members.isError ? <AppButton title="Reintentar lista de miembros" variant="text" onPress={() => void members.refetch()} /> : null}
    {members.isSuccess ? <View style={styles.group}>{members.data.map((member) => {
      const canManage = isOwner && member.role !== "owner";
      const expanded = openMember === member.uid;
      const identity = <>
        <View style={styles.avatar} importantForAccessibility="no-hide-descendants">
          <Typography.LabelMedium>{member.name.trim().slice(0, 1).toLocaleUpperCase("es")}</Typography.LabelMedium>
        </View>
        <View style={styles.copy}>
          <Typography.LabelLarge>{member.uid === user.uid ? `${member.name} (tú)` : member.name}</Typography.LabelLarge>
          <Typography.Caption styles={styles.muted}>{roleLabel[member.role]}</Typography.Caption>
        </View>
      </>;
      return <View key={member.uid} style={styles.member}>
        {canManage ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Gestionar a ${member.name}`}
            accessibilityState={{ expanded, disabled: !!selection }} disabled={!!selection}
            onPress={() => setOpenMember(expanded ? undefined : member.uid)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            {identity}
            <Feather name={expanded ? "chevron-up" : "chevron-right"} size={18} color={colors.textMuted} importantForAccessibility="no" />
          </Pressable>
        ) : <View style={styles.row}>{identity}</View>}
        {canManage && expanded && !selection ? <View style={styles.memberActions}>
          <AppButton title={`Cambiar rol de ${member.name}`} variant="text" onPress={() => setSelection({ action: "changeRole", member })} />
          <AppButton title={`Retirar a ${member.name}`} variant="text" textAndIconColor={colors.textPrimary} onPress={() => setSelection({ action: "removeMember", member })} />
        </View> : null}
      </View>;
    })}</View> : null}
    {isOwner && selected ? <>
      <Typography.BodyMedium>{removal
        ? `${selected.name} perderá el acceso. El historial del espacio se conservará.`
        : `${selected.name} pasará de ${roleLabel[selected.role]} a ${selected.role === "editor" ? "Lector" : "Editor"}.`}</Typography.BodyMedium>
      <AppButton title={removal ? "Confirmar retiro" : "Confirmar cambio de rol"} variant={removal ? "destructive" : "primary"}
        loading={busy} onPress={confirm} />
      <AppButton title="Cancelar" variant="secondary" disabled={busy} onPress={() => setSelection(undefined)} />
    </> : null}
    {message ? <Typography.Caption accessibilityLiveRegion="polite">{message}</Typography.Caption> : null}
    {isOwner ? <OwnerInvitations user={user} spaceId={spaceId} /> : null}
  </View>;
}

export function HouseholdMembers({ user, entry }: { user: User; entry: UserSpace }) {
  return <MemberList key={entry.role} user={user} entry={entry} />;
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sheet: { padding: 16, gap: 12 },
  group: { backgroundColor: colors.surfaceCard, borderRadius: 16, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 12, padding: 12 },
  member: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderDefault },
  memberActions: { paddingHorizontal: 12 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceElevated },
  inviteRow: { gap: 4, paddingVertical: 8 },
  selected: { backgroundColor: colors.surfaceBase, borderLeftWidth: 3, borderLeftColor: colors.brandPrimary },
  muted: { color: colors.textMuted },
  code: { padding: 12, backgroundColor: colors.surfaceBase, textAlign: "center", borderRadius: 12 },
  pressed: { opacity: 0.7 },
});
