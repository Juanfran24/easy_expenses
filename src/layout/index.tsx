import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { AccessibilityInfo, AppState, Image, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "../components/AppButton";
import { launchBrand } from "../components/LaunchSplash/brand";
import Typography from "../components/Typography";
import RootStack from "../navigation";
import { useAuth } from "../context/AuthContext/useAuth";
import { useLogoutConfirmation } from "../context/AuthContext/useLogoutConfirmation";
import { useUserSpaces } from "../features/spaces";
import { useActiveHouseholdAccess } from "../features/spaces/hooks/useActiveHouseholdAccess";
import AuthStack from "../navigation/auth";
import { useStore } from "../store";
import { WorkspaceHalo } from "./WorkspaceHalo";
import { AccountDeletionEntry, useOpenAccountDeletion } from "../features/account-deletion/entry";
import { auth } from "../database";
import { PrivacyNotice } from "../features/privacy-consent/PrivacyNotice";
import { privacyPolicyUrl } from "../features/privacy-consent/notice";
import { BankAlertNotificationHost } from "../features/bank-alerts/BankAlertNotificationHost";
import { BillReminderNotificationHost } from "../features/notifications/BillReminderNotificationHost";

const AccountDeletionScreen = lazy(async () => ({
  default: (await import("../features/account-deletion/AccountDeletionScreen")).AccountDeletionScreen,
}));
const minActionSize = 48;
const footerPadding = { paddingTop: 8, paddingBottom: 12 };
const minFooterHeight = minActionSize + footerPadding.paddingTop + footerPadding.paddingBottom;

function WorkspaceProgress({ message, onRetry, introVisible, allowDeletion }: {
  message: string; onRetry?: () => void; introVisible: boolean; allowDeletion?: boolean;
}) {
  const { handleLogout } = useAuth();
  const { requestLogout, loggingOut, dialog } = useLogoutConfirmation(handleLogout);
  const openAccountDeletion = useOpenAccountDeletion();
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
        </View>
      </ScrollView>
      {/* The app root already reserves bottom/left/right safe-area insets. */}
      <View style={styles.footer}>
        {onRetry ? (
          <View style={styles.retryAction}>
            <AppButton variant="primary" title="Reintentar" onPress={onRetry} />
          </View>
        ) : null}
        {allowDeletion ? <AppButton title="Eliminar cuenta" variant="text" borderless onPress={() => openAccountDeletion()} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
          onPress={requestLogout}
          disabled={loggingOut}
          style={({ pressed }) => [styles.logout, pressed ? styles.pressed : null]}
        >
          <Typography.LabelLarge styles={styles.logoutText}>Cerrar sesión</Typography.LabelLarge>
        </Pressable>
      </View>
      {dialog}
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
  retryAction: { width: "100%", maxWidth: 360, marginBottom: 8 },
  logout: { minHeight: minActionSize, minWidth: minActionSize, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  logoutText: { color: launchBrand.mint, textAlign: "center" },
  pressed: { opacity: 0.72 },
  privacyRecovery: { padding: 24, gap: 16 },
});

function ConsentLogout({ disabled }: { disabled: boolean }) {
  const { handleLogout } = useAuth();
  const { requestLogout, loggingOut, dialog } = useLogoutConfirmation(handleLogout);
  return <>
    <AppButton title="Cerrar sesión" variant="secondary" disabled={disabled || loggingOut} onPress={requestLogout} />
    {dialog}
  </>;
}

// Montar la consulta después de completar el bootstrap: una cuenta nueva
// no debe quedarse con una lista vacía cacheada antes de crear spaceRefs.
function PreparedWorkspace({ user, introVisible }: { user: User; introVisible: boolean }) {
  const { data: spaces, isFetching, refetch } = useUserSpaces();
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { blocked, navigationRevision, retry } = useActiveHouseholdAccess(user);
  if (blocked) return <WorkspaceProgress message="No pudimos abrir este espacio. Revisa tu conexión e inténtalo de nuevo." onRetry={() => void retry()} introVisible={introVisible} />;
  if (spaces?.some(({ space }) => space.id === activeSpaceId)) return <RootStack key={navigationRevision} />;
  if (isFetching) return <WorkspaceProgress message="Cargando tu espacio…" introVisible={introVisible} />;
  return <WorkspaceProgress message="No pudimos abrir tu espacio. Revisa tu conexión e inténtalo de nuevo." onRetry={() => void refetch()} introVisible={introVisible} />;
}

const WorkspaceLayout = ({ introVisible }: { introVisible: boolean }) => {
  const { user, unverifiedEmail, isLoading, workspaceStatus, retryWorkspace, privacyConsent } = useAuth();
  const openAccountDeletion = useOpenAccountDeletion();
  const insets = useSafeAreaInsets();
  const [policyLinkError, setPolicyLinkError] = useState(false);

  if (isLoading) return null;
  if (privacyConsent) {
    const { needsAuthorization, busy, error, retry } = privacyConsent;
    return (
      <ScrollView style={styles.scene} contentContainerStyle={[styles.privacyRecovery, { paddingTop: 24 + insets.top }]}>
        {needsAuthorization ? <PrivacyNotice onLinkError={setPolicyLinkError} /> : (
          <Typography.TitleMedium accessibilityRole="header">Falta guardar tu autorización</Typography.TitleMedium>
        )}
        <Typography.BodyMedium>{needsAuthorization ? "Continúa con la misma cuenta para terminar este paso." : "Toca «Reintentar» para terminar este paso."}</Typography.BodyMedium>
        {error ? <Typography.BodyMedium accessibilityRole="alert">{error}</Typography.BodyMedium> : null}
        <AppButton title={needsAuthorization ? "Autorizar y continuar" : "Reintentar"}
          loading={busy} disabled={needsAuthorization && (!privacyPolicyUrl() || policyLinkError)}
          onPress={() => void retry()} />
        <ConsentLogout disabled={busy} />
        <AppButton title="Eliminar cuenta" variant="text" borderless disabled={busy} onPress={() => openAccountDeletion()} />
      </ScrollView>
    );
  }
  if (!user) return <AuthStack initialRouteName={unverifiedEmail ? "Login" : "Landing"} />;
  if (workspaceStatus === "ready") return <PreparedWorkspace key={user.uid} user={user} introVisible={introVisible} />;
  if (workspaceStatus === "loading") return <WorkspaceProgress message="Preparando tu espacio…" introVisible={introVisible} />;

  return (
    <WorkspaceProgress
      message={workspaceStatus === "legacy"
        ? "Esta cuenta es de una versión anterior de la app. Cierra sesión y crea una cuenta nueva con otro correo."
        : "No pudimos preparar tu espacio. Revisa tu conexión e inténtalo de nuevo."}
      onRetry={retryWorkspace}
      introVisible={introVisible}
      allowDeletion
    />
  );
};

export default function RootLayout({ introVisible = false }: { introVisible?: boolean }) {
  const { user, privacyConsent } = useAuth();
  const [deletion, setDeletion] = useState<{ mode: "request" | "status"; user: User | null; accepted?: boolean }>();
  const currentUid = auth.currentUser?.uid;
  const invalidRequest = deletion?.mode === "request" && deletion.user?.uid !== currentUid
    && (!deletion.accepted || !!currentUid);
  const close = () => setDeletion(undefined);
  useEffect(() => {
    if (invalidRequest) setDeletion(undefined);
  }, [invalidRequest]);
  useEffect(() => {
    const resume = () => {
      void import("../features/account-deletion/device")
        .then(({ resumeAcceptedDeletions }) => resumeAcceptedDeletions()).catch(() => undefined);
    };
    resume();
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") resume(); });
    return () => subscription.remove();
  }, []);
  return <AccountDeletionEntry.Provider value={(mode = "request") => {
    if (mode === "status") {
      setDeletion({ mode, user: null });
      return;
    }
    const candidate = privacyConsent?.user ?? user;
    if (!privacyConsent?.busy && candidate && auth.currentUser?.uid === candidate.uid) {
      setDeletion({ mode, user: candidate });
    }
  }}>
    <WorkspaceLayout introVisible={introVisible} />
    <BankAlertNotificationHost introVisible={introVisible} />
    <BillReminderNotificationHost />
    {deletion && !invalidRequest ? <Modal presentationStyle="fullScreen" statusBarTranslucent onRequestClose={close}>
      <SafeAreaView style={styles.scene} edges={["bottom", "left", "right"]}>
        <Suspense fallback={<AppButton variant="text" title="Volver" onPress={close} />}>
          <AccountDeletionScreen mode={deletion.mode} user={deletion.user} onClose={close}
            onAccepted={() => setDeletion((current) =>
              current === deletion ? { ...current, accepted: true } : current)} />
        </Suspense>
      </SafeAreaView>
    </Modal> : null}
  </AccountDeletionEntry.Provider>;
}
