import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { User } from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { AppButton } from "@/src/components/AppButton";
import { ErrorState } from "@/src/components/ErrorState";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { observeSpaceMembership } from "@/src/data/firebase/repositories/spacesRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { useActiveSpace } from "@/src/features/spaces";
import { timezoneLabel } from "@/src/features/spaces/timezoneLabel";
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
      <Feather name={personal ? "user" : "layers"} size={20} color={colors.textPrimary} importantForAccessibility="no" />
    </View>
    <View style={styles.copy}>
      <Typography.LabelLarge>{entry.space.name}</Typography.LabelLarge>
      <Typography.BodyMedium styles={styles.muted}>
        {personal ? "Solo tú tienes acceso" : `${roleLabel[entry.role]} · ${entry.space.baseCurrency}`}
      </Typography.BodyMedium>
      {active ? <Typography.LabelMedium styles={styles.activeLabel}>En uso</Typography.LabelMedium> : null}
    </View>
    {onPress ? <Feather name="chevron-right" color={colors.textSecondary} size={18} style={styles.chevron} importantForAccessibility="no" /> : null}
  </>;

  const rowStyle = [styles.row, active && styles.activeRow];
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [rowStyle, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : <View style={rowStyle}>{content}</View>;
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
      {error && user ? <ErrorState message="No pudimos actualizar tus espacios. Revisa tu conexión e inténtalo de nuevo."
        onRetry={() => void client.invalidateQueries({ queryKey: queryKeys.spaces(user.uid), exact: true })} /> : null}
      {isLoading && !error ? <Typography.Caption accessibilityLiveRegion="polite">Cargando espacios…</Typography.Caption> : null}
      {personal ? <View style={styles.section}>
        <Typography.TitleMedium accessibilityRole="header">Personal</Typography.TitleMedium>
        <View style={styles.group}>
          <SpaceRow entry={personal} active={activeSpaceId === personal.space.id} />
        </View>
      </View> : null}
      <View style={styles.section}>
        <Typography.TitleMedium accessibilityRole="header">Otros espacios</Typography.TitleMedium>
        {households.length > 0 ? <View style={styles.group}>
          {households.map((entry, index) => (
            <React.Fragment key={entry.space.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <SpaceRow entry={entry} active={activeSpaceId === entry.space.id}
                onPress={() => navigation.navigate("HouseholdDetail", { spaceId: entry.space.id })} />
            </React.Fragment>
          ))}
        </View> : !isLoading && !error ? <View style={styles.group}>
          <Typography.BodyMedium styles={styles.empty}>
            Crea un espacio para tu casa, un viaje o un negocio, o únete a uno con una invitación.
          </Typography.BodyMedium>
        </View> : null}
        {user ? <View style={styles.actions}>
          <AppButton title="Crear espacio" onPress={() => navigation.navigate("CreateHousehold")} />
          <JoinHousehold key={user.uid} user={user} />
        </View> : null}
      </View>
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

  if (failed) return <ErrorState message="No pudimos abrir este espacio. Revisa tu conexión e inténtalo de nuevo." onRetry={() => {
    setFailed(false);
    setAttempt((current) => current + 1);
  }} />;
  if (role === null) return <Typography.BodyMedium accessibilityRole="alert">Ya no tienes acceso a este espacio.</Typography.BodyMedium>;
  if (role === undefined) return <Typography.BodyMedium accessibilityLiveRegion="polite">Comprobando acceso…</Typography.BodyMedium>;

  const confirmedEntry = { ...entry, role };
  return <>
    <View style={styles.householdCard}>
      <Typography.LabelMedium styles={styles.roleLabel}>{`Tu rol: ${roleLabel[role]}`}</Typography.LabelMedium>
      <Typography.TitleLarge>{entry.space.name}</Typography.TitleLarge>
      <Typography.BodyMedium styles={styles.muted}>{`${entry.space.baseCurrency} · ${timezoneLabel(entry.space.timezone)}`}</Typography.BodyMedium>
    </View>
    <HouseholdMembers user={user} entry={confirmedEntry} />
    <View style={styles.section}>
      <Typography.LabelMedium accessibilityRole="header">Salir o pasar el espacio</Typography.LabelMedium>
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
    <SpacesScene title="Espacio">
      {user && entry ? (
        <HouseholdAccess key={JSON.stringify([user.uid, entry.space.id])} user={user} entry={entry} personalSpaceId={personal?.space.id ?? null} />
      ) : isLoading && !error ? (
        <Typography.BodyMedium accessibilityLiveRegion="polite">Cargando espacio…</Typography.BodyMedium>
      ) : (
        <Typography.BodyMedium accessibilityRole="alert">Este espacio no está disponible.</Typography.BodyMedium>
      )}
    </SpacesScene>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 16, paddingBottom: 32, width: "100%", maxWidth: 640, alignSelf: "center" },
  section: { gap: 10, marginTop: 8 },
  actions: { gap: 8 },
  muted: { color: colors.textMuted },
  group: { borderRadius: 12, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.surfaceCard, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "flex-start", minHeight: 64, padding: 14, gap: 12, borderStartWidth: 3, borderStartColor: "transparent" },
  activeRow: { backgroundColor: colors.surfaceElevated, borderStartColor: colors.brandPrimary },
  activeLabel: { color: colors.textPrimary },
  roleLabel: { color: colors.brandPrimary },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderDefault },
  householdCard: { gap: 4, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.borderDefault, backgroundColor: colors.surfaceCard },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  emblem: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceElevated },
  chevron: { marginTop: 8 },
  empty: { padding: 16, color: colors.textMuted },
  pressed: { opacity: 0.7 },
});
