import { APP_NAME } from "@/src/config/brand";
import React, { useRef, useState } from "react";
import { formatDayTime, monthName } from "@/src/utils/dateFormat";
import { Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { Feather, MaterialIcons } from "@expo/vector-icons";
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
import { contactSupport } from "@/src/features/support/contactSupport";
import type { UserSpace } from "@/src/features/spaces/hooks/useUserSpaces";

import { darkTheme } from "@/src/shared/theme/semantic";

export const roleLabel = { owner: "Propietario", editor: "Registrar y editar", viewer: "Solo mirar" };
const { colors } = darkTheme;
const guestRoles = [
  { role: "editor", description: "Anota gastos, paga y cambia lo del espacio" },
  { role: "viewer", description: "Ve todo, pero no puede cambiar nada" },
] as const;
type CreatedInvite = Extract<HouseholdMembershipResult, { kind: "invite-created" }>;
type Selection = { member: HouseholdMember; action?: "changeRole" | "removeMember" };

/** «3 de diciembre», with the year only when it is not the current one. */
function joinedDay({ seconds }: HouseholdMember["joinedAt"]) {
  const date = new Date(seconds * 1000);
  const year = date.getFullYear();
  const month = monthName(`${year}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  return `${date.getDate()} de ${month}${year === new Date().getFullYear() ? "" : ` de ${year}`}`;
}

function MemberAction({ icon, title, subtitle, onPress }: {
  icon: React.ComponentProps<typeof MaterialIcons>["name"]; title: string; subtitle?: string; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <MaterialIcons name={icon} size={24} color={colors.textPrimary} importantForAccessibility="no" />
      <View style={styles.copy}>
        <Typography.LabelLarge>{title}</Typography.LabelLarge>
        {subtitle ? <Typography.Caption styles={styles.muted}>{subtitle}</Typography.Caption> : null}
      </View>
    </Pressable>
  );
}

function OwnerInvitations({ user, spaceId }: { user: User; spaceId: string }) {
  const client = useQueryClient();
  const key = queryKeys.householdInvites(spaceId, user.uid);
  const [created, setCreated] = useState<CreatedInvite>();
  const [role, setRole] = useState<HouseholdGuestRole>();
  const [panel, setPanel] = useState<"create" | "manage">();
  const notifySuccess = useSuccessNotice();
  const [busy, setBusy] = useState(false);
  const dirty = panel === "create" && !created && !!role;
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
        setMessage("Invitación cancelada.");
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
    setRole(undefined);
    setMessage(undefined);
  }

  return (
    <View style={styles.section}>
      <AppButton title="Invitar a alguien" onPress={() => setPanel("create")} />
      <Typography.LabelMedium accessibilityRole="header">Invitaciones</Typography.LabelMedium>
      <AppButton title="Ver invitaciones" variant="secondary" onPress={() => setPanel("manage")} />
      <BottomSheet visible={panel !== undefined} title={panel === "manage" ? "Invitaciones" : "Invitar a alguien"}
        onClose={requestClose} dismissible={!busy} overlay={<SuccessNoticeHost />}>
        {discard.dialog}
        {panel ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheet}>
          {panel === "create" ? (
            created ? <>
              <Typography.BodyMedium>Este código solo se muestra aquí. Compártelo antes de cerrar.</Typography.BodyMedium>
              <Typography.LabelLarge selectable styles={styles.code}>{created.code}</Typography.LabelLarge>
              <AppButton title="Compartir código" onPress={() => shareCode(created)} />
            </> : <>
              <Typography.BodyMedium>¿Qué podrá hacer esta persona?</Typography.BodyMedium>
              <View style={styles.options} accessibilityRole="radiogroup">
                {guestRoles.map((option) => (
                  <Pressable key={option.role} accessibilityRole="radio"
                    accessibilityState={{ checked: role === option.role, disabled: busy }} disabled={busy}
                    onPress={() => setRole(option.role)} style={({ pressed }) => [styles.option, role === option.role && styles.selected, pressed && styles.pressed]}>
                    <MaterialIcons name={role === option.role ? "radio-button-checked" : "radio-button-unchecked"} size={24}
                      color={role === option.role ? colors.brandPrimary : colors.textMuted} importantForAccessibility="no" />
                    <View style={styles.copy}>
                      <Typography.LabelLarge>{roleLabel[option.role]}</Typography.LabelLarge>
                      <Typography.Caption styles={styles.muted}>{option.description}</Typography.Caption>
                    </View>
                  </Pressable>
                ))}
              </View>
              <AppButton title="Crear invitación" loading={busy} disabled={!role}
                onPress={() => role && perform({ action: "createInvite", spaceId, role })} />
            </>
          ) : <>
            {invites.isPending ? <Typography.Caption>Cargando invitaciones…</Typography.Caption> : null}
            {invites.isError ? <>
              <Typography.Caption accessibilityRole="alert">No pudimos cargar las invitaciones.</Typography.Caption>
              <AppButton title="Volver a cargar" variant="text" onPress={() => void invites.refetch()} />
            </> : null}
            {invites.isSuccess && invites.data.length === 0 ? <Typography.Caption>No hay invitaciones pendientes.</Typography.Caption> : null}
            {invites.isSuccess ? invites.data.map((invite) => <View key={invite.inviteId} style={styles.inviteRow}>
              <Typography.BodyMedium>{`${roleLabel[invite.role]} · vence ${formatDayTime(new Date(invite.expiresAt))}`}</Typography.BodyMedium>
              <AppButton title="Cancelar invitación" variant="text" disabled={busy}
                accessibilityLabel={`Cancelar invitación de ${roleLabel[invite.role]} que vence ${formatDayTime(new Date(invite.expiresAt))}`}
                onPress={() => perform({ action: "revokeInvite", spaceId, inviteId: invite.inviteId })} />
            </View>) : null}
          </>}
          {panel === "create" ? <Typography.Caption styles={[styles.muted, styles.centered]}>
            {created ? `Un solo uso · Vence ${formatDayTime(new Date(created.expiresAt))}` : "El código sirve una vez y vence en 7 días."}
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
    if (pending.current || !isOwner || !selection?.action || auth.currentUser !== user) return;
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
      setMessage(result.kind === "member-removed" ? "La persona ya no está en el espacio." : "Cambio guardado.");
    } catch {
      if (auth.currentUser === user) setMessage("No pudimos confirmar el cambio. Revisa la lista antes de volver a confirmar.");
    } finally {
      if (auth.currentUser === user) void client.invalidateQueries({ queryKey: key, exact: true });
      pending.current = false;
      setSelection(undefined);
      setBusy(false);
    }
  }

  const selected = selection?.member;
  const canManage = isOwner && selected?.role !== "owner";
  const close = () => setSelection(undefined);
  return <View style={styles.section}>
    <Typography.LabelMedium accessibilityRole="header">
      {members.isSuccess ? `Personas · ${members.data.length}` : "Personas"}
    </Typography.LabelMedium>
    {members.isPending ? <Typography.Caption>Cargando personas…</Typography.Caption> : null}
    {members.isError ? <>
      <Typography.Caption accessibilityRole="alert">No pudimos cargar las personas.</Typography.Caption>
      <AppButton title="Volver a cargar" variant="text" onPress={() => void members.refetch()} />
    </> : null}
    {members.isSuccess ? <View style={styles.group}>{members.data.map((member) => {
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
        {member.uid === user.uid ? <View style={styles.row}>{identity}</View> : (
          <Pressable accessibilityRole="button" accessibilityHint="Muestra lo que puedes hacer con esta persona"
            onPress={() => { setMessage(undefined); setSelection({ member }); }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            {identity}
            <Feather name="chevron-right" size={18} color={colors.textMuted} importantForAccessibility="no" />
          </Pressable>
        )}
      </View>;
    })}</View> : null}
    {selected ? <BottomSheet visible title={selected.name} onClose={close} dismissible={!busy}>
      <ScrollView contentContainerStyle={styles.sheet}>
        {selection.action && selected.role !== "owner" ? <>
          <Typography.BodyMedium>{selection.action === "removeMember"
            ? `${selected.name} perderá el acceso. Lo que registró se queda en el espacio.`
            : `${selected.name} pasará de «${roleLabel[selected.role]}» a «${roleLabel[selected.role === "editor" ? "viewer" : "editor"]}».`}</Typography.BodyMedium>
          <AppButton title={selection.action === "removeMember" ? "Sí, quitar" : "Sí, cambiar"}
            variant={selection.action === "removeMember" ? "destructive" : "primary"} loading={busy} onPress={confirm} />
          <AppButton title="Volver" variant="secondary" disabled={busy} onPress={() => setSelection({ member: selected })} />
        </> : <>
          <Typography.Caption styles={styles.muted}>
            {`${roleLabel[selected.role]} · en ${entry.space.name} desde el ${joinedDay(selected.joinedAt)}`}
          </Typography.Caption>
          <View>
            {canManage ? <MemberAction icon="swap-horiz" title="Cambiar lo que puede hacer"
              onPress={() => setSelection({ member: selected, action: "changeRole" })} /> : null}
            <MemberAction icon="flag" title="Reportar un problema" subtitle="Abre un correo para soporte"
              onPress={() => { close(); void contactSupport("report"); }} />
            {canManage ? <MemberAction icon="person-remove" title={`Quitar de ${entry.space.name}`} subtitle="Lo que registró se queda en el espacio"
              onPress={() => setSelection({ member: selected, action: "removeMember" })} /> : null}
          </View>
        </>}
      </ScrollView>
    </BottomSheet> : null}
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
  group: { backgroundColor: colors.surfaceCard, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSubtle, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 12, padding: 12 },
  member: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderDefault },
  action: { flexDirection: "row", alignItems: "center", minHeight: 64, gap: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderDefault },
  options: { gap: 10 },
  option: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.borderDefault },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceElevated },
  inviteRow: { gap: 4, paddingVertical: 8 },
  selected: { backgroundColor: colors.surfaceElevated, borderColor: colors.brandPrimary },
  muted: { color: colors.textMuted },
  centered: { textAlign: "center" },
  code: { padding: 12, backgroundColor: colors.surfaceBase, textAlign: "center", borderRadius: 12 },
  pressed: { opacity: 0.7 },
});
