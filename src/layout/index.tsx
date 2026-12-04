import React, { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { AccessibilityInfo, Image, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "../components/AppButton";
import { launchBrand } from "../components/LaunchSplash/brand";
import Typography from "../components/Typography";
import RootStack from "../navigation";
import { useAuth } from "../context/AuthContext/useAuth";
import { useUserSpaces } from "../features/spaces";
import { useActiveHouseholdAccess } from "../features/spaces/hooks/useActiveHouseholdAccess";
import AuthStack from "../navigation/auth";
import { useStore } from "../store";
import { WorkspaceHalo } from "./WorkspaceHalo";

const minActionSize = 48;
const footerPadding = { paddingTop: 8, paddingBottom: 12 };
const minFooterHeight = minActionSize + footerPadding.paddingTop + footerPadding.paddingBottom;

function WorkspaceProgress({ message, onRetry, introVisible }: { message: string; onRetry?: () => void; introVisible: boolean }) {
  const { handleLogout } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [sceneHeight, setSceneHeight] = useState<number>();
  const [viewportHeight, setViewportHeight] = useState<number>();
  const lastAnnouncement = useRef<string | null>(null);
  const scene = sceneHeight ?? (height - insets.bottom);
  const viewport = viewportHeight ?? (scene - minFooterHeight);
  const { markSize } = launchBrand;
  // Keep the splash anchor until it would put the PNG below the viewport.
  // Drop the optional gap first; if even the logo cannot fit, keep it scrollable.
  const paddingTop = insets.top + Math.min(12, Math.max(0, viewport - insets.top - markSize));
  const markBand = {
    minHeight: Math.max(paddingTop + markSize, Math.min(scene / 2 + markSize / 2, viewport)),
    paddingTop,
  };

  useEffect(() => {
    // iOS does not support live regions. Announce only after AppGate has
    // removed the intro, with no timer or queued message from a previous state.
    if (Platform.OS !== "ios" || introVisible || lastAnnouncement.current === message) return;
    lastAnnouncement.current = message;
    AccessibilityInfo.announceForAccessibility(message);
  }, [introVisible, message]);

  return (
    <View
      style={styles.scene}
      onLayout={(event) => setSceneHeight(event.nativeEvent.layout.height)}
      accessibilityElementsHidden={introVisible}
    >
      <StatusBar barStyle="light-content" backgroundColor={launchBrand.background} />
      <LinearGradient
        colors={launchBrand.gradient}
        locations={launchBrand.locations}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <ScrollView
        style={styles.body}
        onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
        contentContainerStyle={styles.bodyContent}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
      >
        <View style={[styles.markBand, markBand]}>
          <View
            style={styles.mark}
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {onRetry ? null : <WorkspaceHalo />}
            <Image source={launchBrand.mark} style={styles.mark} resizeMode="contain" accessible={false} />
          </View>
        </View>
        <View style={styles.messageGroup}>
          <Typography.BodyMedium
            styles={styles.message}
            accessibilityRole={onRetry ? "alert" : undefined}
            accessibilityLiveRegion={onRetry ? "assertive" : "polite"}
          >
            {message}
          </Typography.BodyMedium>
          {onRetry ? <AppButton variant="primary" title="Reintentar" onPress={onRetry} /> : null}
        </View>
      </ScrollView>
      {/* The app root already reserves bottom/left/right safe-area insets. */}
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
          onPress={() => void handleLogout()}
          style={({ pressed }) => [styles.logout, pressed ? styles.pressed : null]}
        >
          <Typography.LabelLarge styles={styles.logoutText}>Cerrar sesión</Typography.LabelLarge>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, backgroundColor: launchBrand.background },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 24, paddingBottom: 16 },
  markBand: { alignItems: "center", justifyContent: "flex-end" },
  mark: { width: launchBrand.markSize, height: launchBrand.markSize },
  messageGroup: { alignSelf: "center", width: "100%", maxWidth: 360, alignItems: "center", gap: 16, marginTop: 16 },
  message: { color: launchBrand.text, textAlign: "center" },
  footer: { alignItems: "center", paddingHorizontal: 24, ...footerPadding },
  logout: { minHeight: minActionSize, minWidth: minActionSize, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  logoutText: { color: launchBrand.mint, textAlign: "center" },
  pressed: { opacity: 0.72 },
});

// Montar la consulta después de completar el bootstrap: una cuenta nueva
// no debe quedarse con una lista vacía cacheada antes de crear spaceRefs.
function PreparedWorkspace({ user, introVisible }: { user: User; introVisible: boolean }) {
  const { data: spaces, isFetching, refetch } = useUserSpaces();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { blocked, navigationRevision, retry } = useActiveHouseholdAccess(user);
  if (blocked) return <WorkspaceProgress message="No pudimos confirmar tu acceso a este Hogar." onRetry={() => void retry()} introVisible={introVisible} />;
  if (spaces?.some(({ space }) => space.id === activeSpaceId)) return <RootStack key={navigationRevision} />;
  if (isFetching) return <WorkspaceProgress message="Cargando tu espacio…" introVisible={introVisible} />;
  return <WorkspaceProgress message="No pudimos abrir tu espacio." onRetry={() => void refetch()} introVisible={introVisible} />;
}

const RootLayout = ({ introVisible = false }: { introVisible?: boolean }) => {
  const { user, unverifiedEmail, isLoading, workspaceStatus, retryWorkspace } = useAuth();

  if (isLoading) return null;
  if (!user) return <AuthStack initialRouteName={unverifiedEmail ? "Login" : "Landing"} />;
  if (workspaceStatus === "ready") return <PreparedWorkspace key={user.uid} user={user} introVisible={introVisible} />;
  if (workspaceStatus === "loading") return <WorkspaceProgress message="Preparando tu espacio…" introVisible={introVisible} />;

  return (
    <WorkspaceProgress
      message={workspaceStatus === "legacy"
        ? "Esta cuenta está marcada para la versión anterior. Contacta con soporte para confirmar cómo continuar; aquí no se migran datos."
        : "No pudimos preparar tu espacio. Revisa tu conexión e inténtalo de nuevo."}
      onRetry={retryWorkspace}
      introVisible={introVisible}
    />
  );
};

export default RootLayout;
