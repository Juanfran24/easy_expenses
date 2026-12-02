import React, { useCallback, useMemo, useState } from "react";
import { Alert, RefreshControl, StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import AppTopBar from "@/src/components/AppTopBar";
import { DateTimeField } from "@/src/components/DateTimeField";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import GoalCard from "@/src/components/GoalCard";
import AppRadio from "@/src/components/Inputs/AppRadio";
import OfflineBanner from "@/src/components/OfflineBanner";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { formatMoney, isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { calculateGoalProgress, useContributeToGoal, useGoalContributions, useGoals } from "@/src/features/goals";
import { GoalContributionSource } from "@/src/models/GoalContribution";
import { RootStackParamList } from "@/src/navigation";
import { color } from "@/src/shared/theme/colors";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";
import { classifyLoadError, Navigation } from "@/src/utils";

type RouteProps = RouteProp<RootStackParamList, "GoalContributions">;
const formatDate = (date: Date) => new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);

const GoalContributions = () => {
  const navigation = Navigation(); const { params } = useRoute<RouteProps>(); const [refreshing, setRefreshing] = useState(false);
  const goalsQuery = useGoals(); const contributionsQuery = useGoalContributions(); const accountsQuery = useAccounts(); const contributeMutation = useContributeToGoal();
  const goal = goalsQuery.data?.find((candidate) => candidate.id === params.goalId);
  const contributions = useMemo(() => (contributionsQuery.data ?? []).filter((item) => item.goalId === params.goalId).sort((a,b) => b.occurredAt.getTime() - a.occurredAt.getTime()), [contributionsQuery.data, params.goalId]);
  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]); const accountNames = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a.name])), [accounts]);
  const [amountMinor, setAmountMinor] = useState<number | null>(null); const [source, setSource] = useState<GoalContributionSource>("manual"); const [sourceAccountId, setSourceAccountId] = useState<string | null>(null); const [occurredAt, setOccurredAt] = useState(new Date()); const [note, setNote] = useState(""); const [amountError, setAmountError] = useState<string>();
  const loadError = goalsQuery.error ?? contributionsQuery.error ?? accountsQuery.error; const noCachedGoal = !goal;
  const isInitialLoading = (goalsQuery.isLoading || contributionsQuery.isLoading || accountsQuery.isLoading) && noCachedGoal && !loadError;
  const { offline, message } = loadError ? classifyLoadError(loadError) : { offline: false, message: "" };
  const refetchAll = useCallback(async () => { await Promise.all([goalsQuery.refetch(), contributionsQuery.refetch(), accountsQuery.refetch()]); }, [goalsQuery, contributionsQuery, accountsQuery]);
  const refresh = useCallback(async () => { setRefreshing(true); await refetchAll(); setRefreshing(false); }, [refetchAll]);
  if (loadError && !offline && noCachedGoal) return <View style={styles.container}><ErrorState message={message} onRetry={refetchAll} /></View>;
  if (isInitialLoading) return <View style={styles.container}><FlexBox style={styles.skeletons}>{[0,1,2].map((i) => <Skeleton key={i} width="100%" height={100} borderRadius={12} />)}</FlexBox></View>;
  if (!goal) return <View style={styles.container}><ErrorState message="Meta no encontrada." onRetry={refetchAll} /></View>;
  const sourceOptions = selectableAccounts(accounts).filter((account) => account.id !== goal.linkedAccountId).map((account) => ({ label: account.name, value: account.id }));
  const submit = async () => { if (amountMinor === null || !isSafeAmountMinor(amountMinor)) { setAmountError("El monto debe ser mayor que cero."); return; } setAmountError(undefined); if (source === "transfer" && !sourceAccountId) { Alert.alert("Error", "Selecciona una cuenta de origen."); return; } try { await contributeMutation.mutateAsync(source === "transfer" ? { goalId: goal.id, source, sourceAccountId: sourceAccountId as string, amountMinor, occurredAt, note: note.trim() || undefined } : { goalId: goal.id, source: "manual", amountMinor, occurredAt, note: note.trim() || undefined }); setAmountMinor(null); setNote(""); } catch (error) { Alert.alert("Error", error instanceof Error ? error.message : "No se pudo registrar el aporte."); } };
  return <ScreenScaffold scroll contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[color.brand]} />}><AppTopBar title="Aportes" onBack={() => navigation.goBack()} />{offline ? <OfflineBanner /> : null}<GoalCard goal={goal} progress={calculateGoalProgress(goal, contributions)} />
    <FlexBox style={styles.section}><Typography.TitleSmall>Aportes registrados</Typography.TitleSmall>{contributions.length === 0 ? <EmptyState icon="savings" title="Esta meta aún no tiene aportes." description="Registra el primero para comenzar." /> : contributions.map((item) => <View key={item.id} style={styles.row}><View style={styles.rowHeader}><Typography.BodyMedium>{formatDate(item.occurredAt)}</Typography.BodyMedium><Typography.BodyMedium>{formatMoney(item.amountMinor, item.currency)}</Typography.BodyMedium></View><Typography.Caption styles={{ color: color.textMuted }}>{item.source === "transfer" ? `Transferencia desde ${accountNames[item.sourceAccountId ?? ""] ?? "Cuenta"}` : "Aporte manual"}</Typography.Caption>{item.note ? <Typography.Caption>{item.note}</Typography.Caption> : null}</View>)}</FlexBox>
    {goal.status === "active" ? <FlexBox style={styles.section}><Typography.TitleSmall>Aportar</Typography.TitleSmall><AmountField label="Monto" amountMinor={amountMinor} currency={goal.currency} onChangeAmount={setAmountMinor} error={!!amountError} errorText={amountError} />{goal.linkedAccountId ? <AppRadio label="Origen" value={source} onValueChange={(value) => { setSource(value as GoalContributionSource); if (value === "manual") setSourceAccountId(null); }} items={[{ label: "Transferencia", value: "transfer" }, { label: "Manual", value: "manual" }]} /> : null}{goal.linkedAccountId && source === "transfer" ? <SelectField label="Cuenta de origen" value={sourceAccountId} options={sourceOptions} onChange={setSourceAccountId} /> : null}<DateTimeField label="Fecha" value={occurredAt} onChange={setOccurredAt} variant="datetime" /><TextField label="Nota (opcional)" value={note} onChangeText={setNote} /><AppButton title="Aportar" onPress={submit} loading={contributeMutation.isPending} /></FlexBox> : <Typography.BodyMedium styles={styles.inactive}>La meta debe estar activa para recibir aportes.</Typography.BodyMedium>}
  </ScreenScaffold>;
};
export default GoalContributions;
const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: color.canvas }, content: { gap: spacing[20], paddingBottom: spacing[32] }, skeletons: { padding: 24, gap: 16 }, section: { gap: formFieldGap }, row: { backgroundColor: color.surface, borderRadius: 12, padding: 14, gap: 4 }, rowHeader: { flexDirection: "row", justifyContent: "space-between", gap: 12 }, inactive: { color: color.textMuted, marginVertical: spacing[16] } });
