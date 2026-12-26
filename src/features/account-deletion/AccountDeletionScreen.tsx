import { APP_NAME } from "@/src/config/brand";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";
import type { User } from "firebase/auth";
import { Fragment, useEffect, useRef, useState } from "react";
import { Linking, Pressable, Share, StyleSheet, View, type ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AppButton } from "@/src/components/AppButton";
import { ExternalLink } from "@/src/components/ExternalLink";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { cleanUpDeletedAccount, getLatestReceipt, getPendingReceipt, savePendingReceipt } from "./device";
import { reauthenticateForDeletion, type DeletionCredential } from "./reauthenticate";
import { deletionToken, getDeletionStatus, loadDeletionPreview, requestAccountDeletion, type DeletionPreview, type DeletionStatus } from "./repository";

const { colors } = darkTheme;
const statusCopy: Record<DeletionStatus, { label: string; description: string }> = {
  pending: { label: "En proceso", description: "Recibimos tu solicitud. La eliminación de tus datos está en curso." },
  completed: { label: "Completada", description: "Eliminamos tu cuenta y los datos asociados en nuestros sistemas activos." },
  review: { label: "En revisión", description: "Necesitamos revisar los datos de la solicitud antes de finalizar." },
};
const privacyPolicy = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
const countFormat = new Intl.NumberFormat("es-CO");

function formatCount(count: number, singular: string, plural: string) {
  return `${countFormat.format(count)} ${count === 1 ? singular : plural}`;
}

function HouseholdImpact({ household }: { household: DeletionPreview["households"][number] }) {
  let label: string;
  let description: string;
  switch (household.action) {
    case "close":
      label = "Se cerrará";
      description = "Eres la única persona activa. Se eliminará el historial de este espacio.";
      break;
    case "transfer":
      label = "Cambia de propietario";
      description = `${household.successor.name} quedará a cargo. Se conservan el historial y los saldos.`;
      break;
    case "leave":
      label = "Sales de este espacio";
      description = "Las demás personas conservan el historial y los saldos.";
      break;
  }
  return <View style={styles.impactRow}>
    <Typography.LabelLarge accessibilityRole="header">{household.name}</Typography.LabelLarge>
    <Typography.LabelMedium>{label}</Typography.LabelMedium>
    <Typography.BodyMedium styles={styles.muted}>{description}</Typography.BodyMedium>
  </View>;
}

function errorCode(error: unknown) {
  return error instanceof Error && "code" in error ? error.code : undefined;
}

function ReceiptStatus({ initialReceipt = "", initialStatus, onClose }: {
  initialReceipt?: string;
  initialStatus?: DeletionStatus;
  onClose: () => void;
}) {
  const [receipt, setReceipt] = useState(initialReceipt);
  const lookup = useMutation({ mutationFn: getDeletionStatus });
  useEffect(() => {
    if (initialReceipt) return;
    let mounted = true;
    void getLatestReceipt().then((saved) => {
      if (mounted && saved) setReceipt((value) => value || saved);
    }).catch(() => undefined);
    return () => { mounted = false; };
  }, [initialReceipt]);

  const status = lookup.data ?? initialStatus;
  const statusCard = status ? <View style={[styles.card, styles.notice]} accessibilityLiveRegion="polite">
    <Typography.TitleMedium accessibilityRole="header">
      {initialReceipt && !lookup.data && status === "pending" ? "Solicitud recibida" : statusCopy[status].label}
    </Typography.TitleMedium>
    <Typography.BodyMedium>{statusCopy[status].description}</Typography.BodyMedium>
  </View> : null;
  return <>
    {initialReceipt ? <>
      {statusCard}
      <View style={styles.section}>
        <Typography.TitleMedium accessibilityRole="header">Tu comprobante</Typography.TitleMedium>
        <Typography.BodyMedium styles={styles.muted}>Guárdalo para consultar el estado después de cerrar sesión.</Typography.BodyMedium>
        <View style={styles.code}>
          <Typography.BodyMedium selectable textBreakStrategy="simple">{initialReceipt}</Typography.BodyMedium>
        </View>
        <AppButton title="Compartir comprobante" variant="secondary" onPress={() => {
          void Share.share({ message: initialReceipt }).catch(() => undefined);
        }} />
      </View>
    </> : <>
      <Typography.BodyMedium>Consulta el estado con el código que recibiste al enviar la solicitud.</Typography.BodyMedium>
      <TextField label="Código del comprobante" value={receipt} onChangeText={(value) => { setReceipt(value); lookup.reset(); }}
        autoCapitalize="none" autoCorrect={false} disabled={lookup.isPending} />
    </>}
    <AppButton title="Consultar estado" loading={lookup.isPending} disabled={!deletionToken.safeParse(receipt.trim()).success}
      onPress={() => lookup.mutate(receipt.trim())} />
    {!initialReceipt ? statusCard : null}
    {lookup.isError ? <View style={[styles.card, styles.notice]}>
      <Typography.BodyMedium accessibilityRole="alert">
        {errorCode(lookup.error) === "functions/not-found"
          ? "No encontramos ese comprobante. Revisa el código e inténtalo de nuevo."
          : "No pudimos consultar el estado. Inténtalo de nuevo."}
      </Typography.BodyMedium>
    </View> : null}
    <AppButton variant="secondary" title="Cerrar" onPress={onClose} />
  </>;
}

export function AccountDeletionScreen({ user, mode, onClose, onAccepted }: {
  user: User | null;
  mode: "request" | "status";
  onClose: () => void;
  onAccepted?: () => void;
}) {
  const uid = user?.uid;
  const [confirmed, setConfirmed] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const queryClient = useQueryClient();
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      queryClient.removeQueries({ queryKey: ["account-deletion", uid], exact: true });
    };
  }, [queryClient, uid]);
  const preview = useQuery({
    queryKey: ["account-deletion", uid],
    enabled: mode === "request" && !!uid,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const saved = uid ? await getPendingReceipt(uid) : null;
      if (saved) {
        try {
          return { accepted: { status: await getDeletionStatus(saved), receipt: saved } };
        } catch (error) {
          if (errorCode(error) !== "functions/not-found") throw error;
        }
      }
      if (!uid) throw new Error("La sesión cambió.");
      const data = await loadDeletionPreview(uid);
      return { data: { ...data, receipt: saved ?? data.receipt } };
    },
  });
  const deletion = useMutation({
    mutationFn: async ({ ownerUid, data }: { ownerUid: string; data: DeletionPreview }) => {
      const { confirmation, receipt, personalIds, notificationIds } = data;
      await savePendingReceipt(ownerUid, { receipt, personalIds, notificationIds });
      try {
        return { status: await requestAccountDeletion(confirmation, receipt), receipt };
      } catch (error) {
        // A lost response does not imply that acceptance failed.
        try { return { status: await getDeletionStatus(receipt), receipt }; }
        catch { throw error; }
      }
    },
    onSuccess: (_, { ownerUid }) => {
      if (!open.current) void cleanUpDeletedAccount(ownerUid).catch(() => undefined);
    },
  });
  const cleanup = useMutation({ mutationFn: (ownerUid: string) => cleanUpDeletedAccount(ownerUid) });
  const removeLocalData = cleanup.mutate;
  const accepted = deletion.data ?? preview.data?.accepted;
  // Capture the result outside QueryClient, which is cleared on sign-out.
  const [receiptResult, setReceiptResult] = useState<typeof accepted>();
  useEffect(() => {
    if (!accepted || !uid || receiptResult) return;
    setReceiptResult(accepted);
    onAccepted?.();
    removeLocalData(uid);
  }, [accepted, uid, receiptResult, removeLocalData, onAccepted]);

  const data = preview.data?.data;
  const submit = async (credential: DeletionCredential) => {
    if (!uid || !confirmed || !data || submitting) return;
    setSubmitting(true);
    setPassword("");
    setFailure("");
    try {
      if (!await reauthenticateForDeletion(uid, credential) || !open.current) return;
      await deletion.mutateAsync({ ownerUid: uid, data });
    } catch (error) {
      if (errorCode(error) === "functions/failed-precondition") {
        setConfirmed(false);
        setVerifying(false);
        setFailure("Tus datos cambiaron. Revisa el resumen antes de confirmar.");
        void preview.refetch();
      } else {
        setFailure(credential.provider === "password"
          ? "No pudimos confirmar la solicitud. Revisa tu contraseña y tu conexión, e inténtalo de nuevo."
          : "No pudimos confirmar la solicitud. Usa la misma cuenta de Google con la que entras y revisa tu conexión.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const result = receiptResult ?? accepted;
  const showingStatus = mode === "status" || !!result;
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [showingStatus, verifying]);

  const canUsePassword = user?.providerData.some(({ providerId }) => providerId === "password");
  const canUseGoogle = user?.providerData.some(({ providerId }) => providerId === "google.com");
  const backToSummary = () => {
    if (submitting) return;
    setPassword("");
    setFailure("");
    setVerifying(false);
    setConfirmed(false);
  };
  return <ScreenScaffold scroll scrollRef={scrollRef} contentContainerStyle={styles.content}
    background={<LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />}>
    <ScreenBackHeader title={showingStatus ? "Estado de eliminación" : verifying ? "Confirma tu identidad" : "Eliminar cuenta"}
      onBack={onClose} />
    {showingStatus ? <>
      <ReceiptStatus initialReceipt={result?.receipt} initialStatus={result?.status} onClose={onClose} />
      {cleanup.isError && uid ? <>
        <Typography.BodyMedium accessibilityRole="alert">Faltó borrar los datos de este teléfono.</Typography.BodyMedium>
        <AppButton title="Borrar datos del teléfono" onPress={() => removeLocalData(uid)} />
      </> : null}
    </> : <>
      {failure ? <Typography.BodyMedium accessibilityRole="alert">{failure}</Typography.BodyMedium> : null}
      {preview.isFetching ? <Typography.BodyMedium accessibilityLiveRegion="polite">Consultando tus datos…</Typography.BodyMedium> : null}
      {preview.isError ? <>
        <Typography.BodyMedium accessibilityRole="alert">No pudimos cargar el resumen. Revisa tu conexión e inténtalo de nuevo.</Typography.BodyMedium>
        <AppButton title="Reintentar" onPress={() => void preview.refetch()} />
      </> : null}
      {data && !verifying ? <>
        <View style={styles.section}>
          <Typography.TitleMedium accessibilityRole="header">Qué se eliminará</Typography.TitleMedium>
          <View style={styles.card}>
            <Typography.BodyMedium>{`Tu cuenta y el acceso a ${APP_NAME}.`}</Typography.BodyMedium>
            <Typography.BodyMedium>{data.personalCount
              ? formatCount(data.personalCount, "espacio Personal y sus datos", "espacios Personales y sus datos")
              : "No hay espacios Personales."}</Typography.BodyMedium>
            {data.legacyCount ? <Typography.BodyMedium styles={styles.muted}>
              {formatCount(data.legacyCount, "registro de la versión anterior", "registros de la versión anterior")}
            </Typography.BodyMedium> : null}
          </View>
        </View>
        {data.households.length > 0 ? <View style={styles.section}>
          <Typography.TitleMedium accessibilityRole="header">Qué pasa con tus otros espacios</Typography.TitleMedium>
          <View style={styles.impactList}>
            {data.households.map((household, index) => <Fragment key={household.spaceId}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <HouseholdImpact household={household} />
            </Fragment>)}
          </View>
          {data.households.some(({ action }) => action !== "close") ?
            <Typography.BodyMedium styles={styles.muted}>Las notas guardadas en espacios que siguen activos podrían conservar referencias personales.</Typography.BodyMedium> : null}
        </View> : null}
        <View style={[styles.card, styles.notice, styles.warning]}>
          <Typography.LabelLarge>Esta acción es definitiva.</Typography.LabelLarge>
          <Typography.BodyMedium>Revisa el resumen antes de continuar.</Typography.BodyMedium>
        </View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: confirmed }}
          style={styles.choice} onPress={() => setConfirmed((value) => !value)}>
          <Feather name={confirmed ? "check-square" : "square"} size={22} color={colors.brandPrimary} importantForAccessibility="no" />
          <Typography.BodyMedium styles={styles.choiceText}>{data.households.length
            ? "Entiendo qué se eliminará y qué pasará con mis otros espacios."
            : "Entiendo qué datos se eliminarán."}</Typography.BodyMedium>
        </Pressable>
        <AppButton title="Continuar" disabled={!confirmed || preview.isFetching} onPress={() => setVerifying(true)} />
      </> : null}
      {data && verifying ? <>
        <View style={styles.section}>
          <Typography.BodyMedium>Confirma que esta es tu cuenta antes de enviar la solicitud.</Typography.BodyMedium>
          {user?.email ? <Typography.BodyMedium styles={styles.muted}>{`Cuenta: ${user.email}`}</Typography.BodyMedium> : null}
        </View>
        <View style={[styles.card, styles.notice, styles.warning]}>
          <Typography.LabelLarge>Al verificar y enviar, iniciarás la eliminación.</Typography.LabelLarge>
        </View>
        {canUsePassword ? <>
          <TextField label="Contraseña actual" value={password} onChangeText={setPassword} type="password"
            autoCapitalize="none" autoComplete="current-password" disabled={submitting} />
          <AppButton variant="destructive" title="Solicitar eliminación" loading={submitting}
            disabled={!password} onPress={() => void submit({ provider: "password", password })} />
        </> : null}
        {canUseGoogle ?
          <AppButton variant={canUsePassword ? "secondary" : "destructive"} title="Eliminar mi cuenta con Google" disabled={submitting}
            onPress={() => void submit({ provider: "google.com" })} /> : null}
        <AppButton variant="secondary" title="Volver al resumen" disabled={submitting} onPress={backToSummary} />
      </> : null}
    </>}
    {privacyPolicy ? <ExternalLink label="Ver la política de privacidad" onPress={() => {
      void Linking.openURL(privacyPolicy).catch(() => undefined);
    }} /> : null}
  </ScreenScaffold>;
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 32, width: "100%", maxWidth: 640, alignSelf: "center" },
  section: { gap: 10 },
  card: { gap: 8, backgroundColor: colors.surfaceCard, borderRadius: 16, borderWidth: 1, borderColor: colors.borderDefault, padding: 16 },
  notice: { borderStartWidth: 3 },
  warning: { borderStartColor: colors.warning },
  code: { backgroundColor: colors.surfaceCard, borderRadius: 12, padding: 12 },
  impactList: { backgroundColor: colors.surfaceCard, borderRadius: 16, borderWidth: 1, borderColor: colors.borderDefault },
  impactRow: { gap: 6, padding: 16 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderDefault },
  muted: { color: colors.textMuted },
  choice: { minHeight: 48, flexDirection: "row", alignItems: "flex-start", paddingVertical: 8, gap: 12 },
  choiceText: { flex: 1 },
});
