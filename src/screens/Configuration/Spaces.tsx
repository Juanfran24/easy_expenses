import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { User } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { ErrorState } from "@/src/components/ErrorState";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { observeSpaceMembership } from "@/src/data/firebase/repositories/spacesRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { useActiveSpace } from "@/src/features/spaces";
import type { UserSpace } from "@/src/features/spaces/hooks/useUserSpaces";
import type { SpaceRole } from "@/src/models/Space";
import type { RootStackParamList } from "@/src/navigation";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { Navigation } from "@/src/utils";
import { HouseholdMembers, roleLabel } from "./HouseholdMembers";
import { HouseholdMembershipActions } from "./HouseholdMembershipActions";
import { JoinHousehold } from "./JoinHousehold";

const { colors } = darkTheme;

function SpacesScene({ title, children }: { title: string; children: React.ReactNode }) {
  const navigation = Navigation();
  return (
    <ScreenScaffold
      scroll
      horizontalPadding={16}
      contentContainerStyle={styles.screen}
      background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}
    >
      <ScreenBackHeader title={title} onBack={() => navigation.goBack()} />
      {children}
    </ScreenScaffold>
  );
}

function SpaceRow({ entry, active, onPress }: { entry: UserSpace; active: boolean; onPress?: () => void }) {
  const personal = entry.space.type === "personal";
  const content = <>
    <View style={styles.emblem}>
      <Feather name={personal ? "user" : "home"} size={20} color={colors.brandPrimary} importantForAccessibility="no" />
    </View>
    <View style={styles.copy}>
      <Typography.LabelLarge>{entry.space.name}</Typography.LabelLarge>
      <Typography.Caption styles={styles.muted}>{personal ? "Solo tú tienes acceso" : roleLabel[entry.role]}</Typography.Caption>
    </View>
    {active ? <Typography.Caption styles={styles.active}>Activo</Typography.Caption> : null}
    {onPress ? <Feather name="chevron-right" color={colors.textSecondary} size={18} importantForAccessibility="no" /> : null}
  </>;

  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : <View style={styles.row}>{content}</View>;
}

export function Spaces() {
  const navigation = Navigation();
  const { user } = useAuth();
  const client = useQueryClient();
  const { spaces, activeSpaceId, isLoading, error } = useActiveSpace();
  const personal = spaces.find(({ space }) => space.type === "personal");
  const households = spaces.filter(({ space }) => space.type === "household");

  return (
    <SpacesScene title="Espacios">
      <Typography.TitleLarge>Tus espacios</Typography.TitleLarge>
      <Typography.BodyMedium styles={styles.muted}>Consulta los espacios a los que tienes acceso.</Typography.BodyMedium>
      {error && user ? <ErrorState message="No pudimos actualizar tus espacios."
        onRetry={() => void client.invalidateQueries({ queryKey: queryKeys.spaces(user.uid), exact: true })} /> : null}
      {isLoading && !error ? <Typography.Caption accessibilityLiveRegion="polite">Cargando espacios…</Typography.Caption> : null}
      {personal ? <View style={styles.section}>
        <Typography.LabelMedium accessibilityRole="header">Personal</Typography.LabelMedium>
        <View style={styles.group}>
          <SpaceRow entry={personal} active={activeSpaceId === personal.space.id} />
        </View>
      </View> : null}
      <View style={styles.section}>
        <Typography.LabelMedium accessibilityRole="header">Hogares</Typography.LabelMedium>
        <View style={styles.group}>
          {households.map((entry) => (
            <SpaceRow key={entry.space.id} entry={entry} active={activeSpaceId === entry.space.id}
              onPress={() => navigation.navigate("HouseholdDetail", { spaceId: entry.space.id })} />
          ))}
          {!isLoading && !error && households.length === 0 ? (
            <Typography.BodyMedium styles={styles.empty}>Aún no perteneces a un Hogar.</Typography.BodyMedium>
          ) : null}
        </View>
      </View>
      {user ? <View style={styles.section}>
        <Typography.LabelMedium accessibilityRole="header">¿Tienes una invitación?</Typography.LabelMedium>
        <JoinHousehold key={user.uid} user={user} />
      </View> : null}
    </SpacesScene>
  );
}

function HouseholdAccess({ user, entry, personalSpaceId }: { user: User; entry: UserSpace; personalSpaceId: string | null }) {
  const [role, setRole] = useState<SpaceRole | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const spaceId = entry.space.id;

  useEffect(() => {
    let current = true;
    const stop = observeSpaceMembership(user.uid, spaceId, (confirmedRole) => {
      if (current) {
        setRole(confirmedRole);
        setFailed(false);
      }
    }, () => {
      if (current) {
        setRole(undefined);
        setFailed(true);
      }
    });
    return () => {
      current = false;
      stop();
    };
  }, [user, spaceId, attempt]);

  if (failed) return <ErrorState message="No pudimos confirmar tu acceso al Hogar." onRetry={() => {
    setFailed(false);
    setAttempt((current) => current + 1);
  }} />;
  if (role === null) return <Typography.BodyMedium accessibilityRole="alert">Ya no tienes acceso a este Hogar.</Typography.BodyMedium>;
  if (role === undefined) return <Typography.BodyMedium accessibilityLiveRegion="polite">Comprobando acceso…</Typography.BodyMedium>;

  const confirmedEntry = { ...entry, role };
  return <>
    <View style={styles.hero}>
      <View style={styles.emblem}><Feather name="home" size={22} color={colors.brandPrimary} importantForAccessibility="no" /></View>
      <View style={styles.copy}>
        <Typography.TitleLarge>{entry.space.name}</Typography.TitleLarge>
        <Typography.BodyMedium styles={styles.muted}>{`Tu rol: ${roleLabel[role]}`}</Typography.BodyMedium>
      </View>
    </View>
    <HouseholdMembers user={user} entry={confirmedEntry} />
    <View style={styles.section}>
      <Typography.LabelMedium accessibilityRole="header">Propiedad y acceso</Typography.LabelMedium>
      <HouseholdMembershipActions uid={user.uid} entry={confirmedEntry} personalSpaceId={personalSpaceId} />
    </View>
  </>;
}

export function HouseholdDetail({ route }: NativeStackScreenProps<RootStackParamList, "HouseholdDetail">) {
  const { user } = useAuth();
  const { spaces, isLoading, error } = useActiveSpace();
  const entry = spaces.find(({ space }) => space.id === route.params.spaceId && space.type === "household");
  const personal = spaces.find(({ space }) => space.type === "personal");
  return (
    <SpacesScene title="Hogar">
      {user && entry ? (
        <HouseholdAccess key={JSON.stringify([user.uid, entry.space.id])} user={user} entry={entry} personalSpaceId={personal?.space.id ?? null} />
      ) : isLoading && !error ? (
        <Typography.BodyMedium accessibilityLiveRegion="polite">Cargando Hogar…</Typography.BodyMedium>
      ) : (
        <Typography.BodyMedium accessibilityRole="alert">Este Hogar no está disponible.</Typography.BodyMedium>
      )}
    </SpacesScene>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 12, paddingBottom: 32 },
  section: { gap: 8, marginTop: 12 },
  muted: { color: colors.textMuted },
  group: { borderRadius: 18, backgroundColor: colors.surfaceCard, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", minHeight: 64, padding: 12, gap: 10 },
  hero: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  emblem: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceElevated },
  active: { borderWidth: 1, borderColor: colors.borderDefault, borderRadius: 24, paddingHorizontal: 8, paddingVertical: 3 },
  empty: { padding: 12 },
  pressed: { opacity: 0.7 },
});
