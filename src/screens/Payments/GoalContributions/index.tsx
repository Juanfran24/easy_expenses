import React, { useCallback, useMemo, useState } from "react";
import { formatDay, formatDayTime } from "@/src/utils/dateFormat";
import { RefreshControl, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { DateAndTimeFields } from "@/src/components/DateTimeField/DateAndTimeFields";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FilterChip } from "@/src/components/FilterChip";
import { FlexBox } from "@/src/components/FlexBox";
import GoalCard from "@/src/components/GoalCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import { OptionalFields, PlanFormGroup, PlanningForm } from "@/src/components/PlanningForm";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { isSafeAmountMinor } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { calculateGoalProgress, useContributeToGoal, useGoalContributions, useGoals } from "@/src/features/goals";
import type { UserSpace } from "@/src/features/spaces";
import { GoalContributionSource } from "@/src/models/GoalContribution";
import { RootStackParamList } from "@/src/navigation";
import { color } from "@/src/shared/theme/colors";
import { classifyLoadError, Navigation } from "@/src/utils";
import { canWritePlan, usePlanRouteSpace, usePlanWriteGuard } from "../planAccess";

type RouteProps = RouteProp<RootStackParamList, "GoalContributions">;

const GoalContributions = () => {
  const activeSpace = usePlanRouteSpace();
  const navigation = Navigation();
  if (activeSpace) return <ContributionsDetail activeSpace={activeSpace} />;

  return (
    <PlanningForm title="Aportes" description="Vuelve a abrir esta pantalla desde el espacio activo." onBack={() => navigation.goBack()}>
      {null}
    </PlanningForm>
  );
};

const ContributionsDetail = ({ activeSpace }: { activeSpace: UserSpace }) => {
  const money = useMoneyFormat();
  const navigation = Navigation(); const { params } = useRoute<RouteProps>(); const [refreshing, setRefreshing] = useState(false);
  const canWrite = canWritePlan(activeSpace.role);
  const beginWrite = usePlanWriteGuard(activeSpace.space.id, canWrite);
  const goalsQuery = useGoals(); const contributionsQuery = useGoalContributions(); const accountsQuery = useAccounts(); const contributeMutation = useContributeToGoal();
  const goal = goalsQuery.data?.find((candidate) => candidate.id === params.goalId);
  const contributions = useMemo(() => (contributionsQuery.data ?? []).filter((item) => item.goalId === params.goalId).sort((a,b) => b.occurredAt.getTime() - a.occurredAt.getTime()), [contributionsQuery.data, params.goalId]);
  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]); const accountNames = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a.name])), [accounts]);
  const [amountMinor, setAmountMinor] = useState<number | null>(null); const [source, setSource] = useState<GoalContributionSource>("manual"); const [sourceAccountId, setSourceAccountId] = useState<string | null>(null); const [occurredAt, setOccurredAt] = useState(new Date()); const [note, setNote] = useState(""); const [amountError, setAmountError] = useState<string>();
  const discard = useDiscardChanges(navigation, [amountMinor, source, sourceAccountId, occurredAt, note]);
  const notifySuccess = useSuccessNotice();
  const loadError = goalsQuery.error ?? contributionsQuery.error ?? accountsQuery.error; const noCachedGoal = !goal;
  const isInitialLoading = (goalsQuery.isLoading || contributionsQuery.isLoading || accountsQuery.isLoading) && noCachedGoal && !loadError;
  const { offline, message } = loadError ? classifyLoadError(loadError) : { offline: false, message: "" };
  const refetchAll = useCallback(async () => { await Promise.all([goalsQuery.refetch(), contributionsQuery.refetch(), accountsQuery.refetch()]); }, [goalsQuery, contributionsQuery, accountsQuery]);
  const refresh = useCallback(async () => { setRefreshing(true); await refetchAll(); setRefreshing(false); }, [refetchAll]);
  if (loadError && !offline && noCachedGoal) return <View style={styles.container}><ErrorState message={message} onRetry={refetchAll} /></View>;
  if (isInitialLoading) return <View style={styles.container}><FlexBox style={styles.skeletons}>{[0,1,2].map((i) => <Skeleton key={i} width="100%" height={100} borderRadius={12} />)}</FlexBox></View>;
  if (!goal) return <View style={styles.container}><ErrorState message="Meta no encontrada." onRetry={refetchAll} /></View>;
  const sourceOptions = selectableAccounts(accounts).filter((account) => account.id !== goal.linkedAccountId).map((account) => ({ label: account.name, value: account.id }));
  const submit = async () => {
    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      setAmountError("El monto debe ser mayor que cero.");
      return;
    }
    setAmountError(undefined);
    if (source === "transfer" && !sourceAccountId) {
      AppDialog.alert("Revisa los datos", "Selecciona una cuenta de origen.");
      return;
    }
    try {
      const values = { goalId: goal.id, amountMinor, occurredAt, note: note.trim() || undefined };
      await contributeMutation.mutateAsync(source === "transfer" && sourceAccountId
        ? { ...values, source, sourceAccountId }
        : { ...values, source: "manual" });
      setAmountMinor(null);
      setNote("");
      discard.markSaved([null, source, sourceAccountId, occurredAt, ""]);
      notifySuccess("Aporte registrado");
    } catch (error) {
      AppDialog.alert("Error", error instanceof Error ? error.message : "No se pudo registrar el aporte.");
    }
  };
  const canContribute = canWrite && goal.status === "active";

  return (
    <PlanningForm
      title={canContribute ? "Registrar aporte" : "Aportes"}
      description={goal.name}
      onBack={() => navigation.goBack()}
      emblem={{ icon: goal.icon as React.ComponentProps<typeof MaterialIcons>["name"], color: goal.color }}
      amountError={amountError}
      amount={canContribute ? (
        <AmountField
          label="Monto del aporte"
          appearance="hero"
          amountMinor={amountMinor}
          currency={goal.currency}
          onChangeAmount={(amount) => { setAmountMinor(amount); setAmountError(undefined); }}
          error={!!amountError}
          errorText={amountError}
        />
      ) : undefined}
      submit={canContribute ? <AppButton title="Aportar" onPress={() => { if (beginWrite()) return submit(); }} loading={contributeMutation.isPending} /> : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[color.brand]} />}
    >
      {discard.dialog}
      {offline ? <OfflineBanner /> : null}
      {canContribute ? (
        <>
          <PlanFormGroup title="Origen del aporte">
            {goal.linkedAccountId ? (
              <View style={styles.sourceOptions}>
                <FilterChip appearance="subtle" label="Manual" selected={source === "manual"} onPress={() => { setSource("manual"); setSourceAccountId(null); }} />
                <FilterChip appearance="subtle" label="Transferencia" selected={source === "transfer"} onPress={() => setSource("transfer")} />
              </View>
            ) : null}
            <Typography.BodyMedium styles={styles.secondary}>
              {source === "transfer" ? "Mueve dinero a la cuenta vinculada de la meta." : "Registra lo que ya ahorraste sin mover dinero entre cuentas."}
            </Typography.BodyMedium>
            {goal.linkedAccountId && source === "transfer" ? (
              <SelectField label="Cuenta de origen" value={sourceAccountId} options={sourceOptions} onChange={setSourceAccountId} />
            ) : null}
          </PlanFormGroup>
          <OptionalFields title="Fecha y nota" hint={formatDayTime(occurredAt, activeSpace.space.timezone)}>
            <DateAndTimeFields value={occurredAt} onChange={setOccurredAt} timezone={activeSpace.space.timezone} />
            <TextField label="Nota (opcional)" value={note} onChangeText={setNote} />
          </OptionalFields>
        </>
      ) : canWrite ? (
        <Typography.BodyMedium styles={styles.secondary}>La meta debe estar activa para recibir aportes.</Typography.BodyMedium>
      ) : null}
      <PlanFormGroup title="Progreso de la meta">
        <GoalCard goal={goal} progress={calculateGoalProgress(goal, contributions)} />
      </PlanFormGroup>
      <PlanFormGroup title="Aportes registrados">
        {contributions.length === 0 ? (
          <EmptyState icon="savings" title="Esta meta aún no tiene aportes." description={canContribute ? "Registra el primero para comenzar." : undefined} />
        ) : contributions.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={styles.rowHeader}>
              <Typography.BodyMedium>{formatDay(item.occurredAt, activeSpace.space.timezone)}</Typography.BodyMedium>
              <Typography.LabelLarge styles={styles.amount}>{money(item.amountMinor, item.currency)}</Typography.LabelLarge>
            </View>
            <Typography.Caption styles={styles.secondary}>
              {item.source === "transfer" ? `Transferencia desde ${accountNames[item.sourceAccountId ?? ""] ?? "Cuenta"}` : "Aporte manual"}
            </Typography.Caption>
            {item.note ? <Typography.Caption>{item.note}</Typography.Caption> : null}
          </View>
        ))}
      </PlanFormGroup>
    </PlanningForm>
  );
};
export default GoalContributions;
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: color.canvas },
  skeletons: { padding: 24, gap: 16 },
  sourceOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  secondary: { color: color.textSecondary },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border, paddingBottom: 12, gap: 4 },
  rowHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  amount: { fontVariant: ["tabular-nums"], flexShrink: 1 },
});
