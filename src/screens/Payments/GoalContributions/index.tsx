import React, { useCallback, useMemo, useRef, useState } from "react";
import { formatDay, formatDayTime } from "@/src/utils/dateFormat";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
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
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { describeMaskedMoney, isSafeAmountMinor } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { calculateGoalProgress, useContributeToGoal, useGoalContributions, useGoals, useUndoGoalContribution } from "@/src/features/goals";
import { GoalContributionAlreadySavedError } from "@/src/features/goals/goalInvariants";
import type { UserSpace } from "@/src/features/spaces";
import type { GoalContribution, GoalContributionSource } from "@/src/models/GoalContribution";
import type { GoalStatus } from "@/src/models/SavingsGoal";
import { RootStackParamList } from "@/src/navigation";
import { color } from "@/src/shared/theme/colors";
import { summarizeLoad, Navigation } from "@/src/utils";
import { canWritePlan, usePlanRouteSpace, usePlanWriteGuard } from "../planAccess";

type RouteProps = RouteProp<RootStackParamList, "GoalContributions">;

const CLOSED_REASONS: Record<Exclude<GoalStatus, "active">, string> = {
  paused: "Esta meta está en pausa. Reactívala en «Editar meta» para aportar.",
  completed: "Ya completaste esta meta: no recibe más aportes.",
  archived: "Esta meta está archivada: ya no recibe aportes.",
};

const GoalContributions = () => {
  const activeSpace = usePlanRouteSpace();
  const navigation = Navigation();
  if (activeSpace) return <ContributionsDetail activeSpace={activeSpace} />;

  return (
    <PlanningForm title="Aportes" description="Cambiaste de espacio. Vuelve a Plan y ábrela de nuevo." onBack={() => navigation.goBack()}>
      {null}
    </PlanningForm>
  );
};

const ContributionsDetail = ({ activeSpace }: { activeSpace: UserSpace }) => {
  const money = useMoneyFormat();
  const navigation = Navigation(); const { params } = useRoute<RouteProps>(); const [refreshing, setRefreshing] = useState(false);
  const canWrite = canWritePlan(activeSpace.role);
  const beginWrite = usePlanWriteGuard(activeSpace.space.id, canWrite);
  const goalsQuery = useGoals(); const contributionsQuery = useGoalContributions(); const accountsQuery = useAccounts(); const contributeMutation = useContributeToGoal(); const undoMutation = useUndoGoalContribution();
  const goal = goalsQuery.data?.find((candidate) => candidate.id === params.goalId);
  const contributions = useMemo(() => (contributionsQuery.data ?? []).filter((item) => item.goalId === params.goalId).sort((a,b) => b.occurredAt.getTime() - a.occurredAt.getTime()), [contributionsQuery.data, params.goalId]);
  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]); const accountNames = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a.name])), [accounts]);
  const [amountMinor, setAmountMinor] = useState<number | null>(null); const [source, setSource] = useState<GoalContributionSource>("manual"); const [sourceAccountId, setSourceAccountId] = useState<string | null>(null); const [occurredAt, setOccurredAt] = useState(new Date()); const [note, setNote] = useState(""); const [amountError, setAmountError] = useState<string>();
  const discard = useDiscardChanges(navigation, [amountMinor, source, sourceAccountId, occurredAt, note]);
  const notifySuccess = useSuccessNotice();
  const attempt = useRef<WriteAttempt>({});
  const [undoTarget, setUndoTarget] = useState<{ item: GoalContribution; stillAllowed: () => boolean } | null>(null);
  if (undoTarget && !canWrite) setUndoTarget(null);
  const { blockingMessage, isInitialLoading, offline } = summarizeLoad([goalsQuery, contributionsQuery, accountsQuery]);
  const refetchAll = useCallback(async () => { await Promise.all([goalsQuery.refetch(), contributionsQuery.refetch(), accountsQuery.refetch()]); }, [goalsQuery, contributionsQuery, accountsQuery]);
  const refresh = useCallback(async () => { setRefreshing(true); await refetchAll(); setRefreshing(false); }, [refetchAll]);
  const withoutGoal = (content: React.ReactNode) => <PlanningForm title="Aportes" onBack={() => navigation.goBack()}>{content}</PlanningForm>;
  if (blockingMessage) return withoutGoal(<ErrorState message={blockingMessage} onRetry={refetchAll} />);
  if (isInitialLoading) return withoutGoal(<FlexBox style={styles.skeletons}>{[0,1,2].map((i) => <Skeleton key={i} width="100%" height={100} borderRadius={12} />)}</FlexBox>);
  if (!goal) return withoutGoal(<ErrorState message={offline ? "No pudimos abrir esta meta. Revisa tu conexión e inténtalo de nuevo." : "No encontramos esta meta. Puede que alguien la haya eliminado."} onRetry={refetchAll} />);
  const sourceOptions = selectableAccounts(accounts).filter((account) => account.id !== goal.linkedAccountId).map((account) => ({ label: account.name, value: account.id }));
  const submit = async () => {
    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      setAmountError("Escribe un monto mayor que cero.");
      return;
    }
    setAmountError(undefined);
    if (source === "transfer" && !sourceAccountId) {
      AppDialog.alert("Revisa los datos", "Elige de qué cuenta sale.");
      return;
    }
    try {
      const values = { goalId: goal.id, amountMinor, occurredAt, note: note.trim() || undefined, attempt: attempt.current };
      await contributeMutation.mutateAsync(source === "transfer" && sourceAccountId
        ? { ...values, source, sourceAccountId }
        : { ...values, source: "manual" });
      attempt.current = {};
      setAmountMinor(null);
      setNote("");
      discard.markSaved([null, source, sourceAccountId, occurredAt, ""]);
      notifySuccess("Aporte registrado");
    } catch (error) {
      if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
      if (error instanceof GoalContributionAlreadySavedError) {
        attempt.current = {};
        return AppDialog.alert("Aporte ya registrado", error.message);
      }
      console.error("Error al registrar el aporte:", error);
      AppDialog.alert("No se guardó el aporte", "Revisa tu conexión e inténtalo de nuevo.");
    }
  };
  const canContribute = canWrite && goal.status === "active";
  const progress = calculateGoalProgress(goal, contributions);

  const requestUndo = (item: GoalContribution) => {
    const stillAllowed = beginWrite();
    if (stillAllowed) setUndoTarget({ item, stillAllowed });
  };
  const confirmUndo = async () => {
    if (!undoTarget?.stillAllowed()) return;
    try {
      await undoMutation.mutateAsync(undoTarget.item.id);
      setUndoTarget(null);
      notifySuccess("Aporte deshecho");
    } catch (error) {
      setUndoTarget(null);
      if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
      AppDialog.alert("No se pudo deshacer el aporte", "Sigue registrado. Revisa tu conexión e inténtalo de nuevo.");
    }
  };
  const describeUndo = ({ amountMinor: undone, currency, source: from, sourceAccountId: account }: GoalContribution) => {
    const result = `${goal.name} quedará con ${money(progress.contributedMinor - undone, currency)}.`;
    return from === "transfer"
      ? `${result} También se anula la transferencia y los ${money(undone, currency)} vuelven a ${accountNames[account ?? ""] ?? "la cuenta de origen"}.`
      : result;
  };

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
          <PlanFormGroup title="¿De dónde sale?">
            {goal.linkedAccountId ? (
              <View style={styles.sourceOptions}>
                <FilterChip appearance="subtle" label="Solo anotarlo" selected={source === "manual"} onPress={() => { setSource("manual"); setSourceAccountId(null); }} />
                <FilterChip appearance="subtle" label="Pasar de una cuenta" selected={source === "transfer"} onPress={() => setSource("transfer")} />
              </View>
            ) : null}
            <Typography.BodyMedium styles={styles.secondary}>
              {source === "transfer" ? "Registra que pasaste dinero de una de tus cuentas a la cuenta donde ahorras. No mueve dinero en tu banco." : "Registra lo que ya ahorraste, sin cambiar el saldo de tus cuentas."}
            </Typography.BodyMedium>
            {goal.linkedAccountId && source === "transfer" ? (
              <SelectField label="Cuenta de origen" value={sourceAccountId} options={sourceOptions} onChange={setSourceAccountId} />
            ) : null}
          </PlanFormGroup>
          <OptionalFields title="Fecha y nota" hint={formatDayTime(occurredAt, activeSpace.space.timezone)}>
            <DateAndTimeFields value={occurredAt} onChange={setOccurredAt} timezone={activeSpace.space.timezone} />
            <TextField label="Nota (opcional)" value={note} onChangeText={setNote} maxLength={1000} />
          </OptionalFields>
        </>
      ) : canWrite && goal.status !== "active" ? (
        <Typography.BodyMedium styles={styles.secondary}>{CLOSED_REASONS[goal.status]}</Typography.BodyMedium>
      ) : null}
      <PlanFormGroup title="Progreso de la meta">
        <GoalCard goal={goal} progress={progress} />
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
            <View style={styles.rowDetail}>
              <Typography.Caption styles={[styles.secondary, styles.source]}>
                {item.source === "transfer" ? `Transferencia desde ${accountNames[item.sourceAccountId ?? ""] ?? "Cuenta"}` : "Aporte manual"}
              </Typography.Caption>
              {canWrite ? (
                <Pressable
                  onPress={() => requestUndo(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Deshacer el aporte de ${describeMaskedMoney(money(item.amountMinor, item.currency))} del ${formatDay(item.occurredAt, activeSpace.space.timezone)}`}
                  style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
                >
                  <MaterialIcons name="undo" size={18} color={color.brand} importantForAccessibility="no" />
                  <Typography.LabelMedium styles={styles.undoLabel}>Deshacer</Typography.LabelMedium>
                </Pressable>
              ) : null}
            </View>
            {item.note ? <Typography.Caption>{item.note}</Typography.Caption> : null}
          </View>
        ))}
      </PlanFormGroup>
      <ConfirmDialog
        visible={!!undoTarget}
        title="¿Deshacer este aporte?"
        message={undoTarget ? describeUndo(undoTarget.item) : ""}
        cancelLabel="Volver"
        confirmLabel="Deshacer"
        tone="destructive"
        loading={undoMutation.isPending}
        onConfirm={confirmUndo}
        onCancel={() => setUndoTarget(null)}
      />
    </PlanningForm>
  );
};
export default GoalContributions;
const styles = StyleSheet.create({
  skeletons: { padding: 24, gap: 16 },
  sourceOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  secondary: { color: color.textSecondary },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border, paddingBottom: 12, gap: 4 },
  rowHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  rowDetail: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8 },
  source: { flexShrink: 1 },
  undo: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 4 },
  undoLabel: { color: color.brand },
  pressed: { opacity: 0.6 },
  amount: { fontVariant: ["tabular-nums"], flexShrink: 1 },
});
