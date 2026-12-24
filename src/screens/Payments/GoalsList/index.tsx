import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { PlanAddButton, planAddListPadding } from "../PlanAddButton";
import { PlanEmptyState } from "../PlanEmptyState";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import GoalCard from "@/src/components/GoalCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { calculateGoalProgress, useGoalContributions, useGoals } from "@/src/features/goals";
import { serializeSavingsGoal, GoalStatus } from "@/src/models/SavingsGoal";
import { summarizeLoad, Navigation } from "@/src/utils";

const SECTIONS: { status: Exclude<GoalStatus, "archived">; label: string }[] = [{ status: "active", label: "Activas" }, { status: "paused", label: "Pausadas" }, { status: "completed", label: "Completadas" }];
const GoalsList = ({ canCreate = true }: { canCreate?: boolean }) => {
  const navigation = Navigation(); const [refreshing, setRefreshing] = useState(false);
  const goalsQuery = useGoals(); const contributionsQuery = useGoalContributions();
  // Las archivadas no se muestran: solo con ellas, la pantalla quedaría en blanco.
  const goals = useMemo(() => (goalsQuery.data ?? []).filter(({ status }) => status !== "archived"), [goalsQuery.data]);
  const contributions = useMemo(() => contributionsQuery.data ?? [], [contributionsQuery.data]);
  const hasNoData = goals.length === 0;
  const { blockingMessage, isInitialLoading, offline } = summarizeLoad([goalsQuery, contributionsQuery]);
  const refetchAll = useCallback(async () => { await Promise.all([goalsQuery.refetch(), contributionsQuery.refetch()]); }, [goalsQuery, contributionsQuery]);
  const handleRefresh = useCallback(async () => { setRefreshing(true); await refetchAll(); setRefreshing(false); }, [refetchAll]);
  if (blockingMessage) return <View style={styles.container}><ErrorState message={blockingMessage} onRetry={refetchAll} /></View>;
  if (isInitialLoading) return <View style={styles.container}><FlexBox style={styles.skeletons}><Skeleton width="50%" height={24} />{[0,1,2].map((i) => <Skeleton key={i} width="100%" height={140} borderRadius={12} />)}</FlexBox></View>;
  const createGoal = () => navigation.navigate("CreateGoal", undefined);
  return <>
  <ScrollView
    showsVerticalScrollIndicator={false}
    showsHorizontalScrollIndicator={false}
    style={styles.container}
    contentContainerStyle={styles.content}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[darkTheme.colors.brandPrimary]} progressBackgroundColor={darkTheme.colors.surfaceCard} />}
  >
    {offline ? <View style={styles.offline}><OfflineBanner /></View> : null}
    {hasNoData && canCreate ? (
      <PlanEmptyState
        icon="flag"
        title="Ahorra para algo que te importa"
        description="Un viaje, una emergencia, un regalo. Verás cuánto llevas y cuánto te falta."
        actionLabel="Crear meta"
        onAction={createGoal}
      />
    ) : hasNoData ? (
      <EmptyState icon="savings" title="Aún no hay metas de ahorro." />
    ) : SECTIONS.map(({ status, label }) => {
      const items = goals.filter((goal) => goal.status === status);
      if (!items.length) return null;
      return (
        <FlexBox key={status} style={styles.section}>
          <Typography.H6.SemiBold accessibilityRole="header">{label}</Typography.H6.SemiBold>
          <FlexBox style={styles.list}>
            {items.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                progress={calculateGoalProgress(goal, contributions)}
                onPress={() => navigation.navigate("GoalContributions", { goalId: goal.id })}
                onEditPress={canCreate ? () => navigation.navigate("CreateGoal", { goal: serializeSavingsGoal(goal) }) : undefined}
                readOnly={!canCreate}
              />
            ))}
          </FlexBox>
        </FlexBox>
      );
    })}
  </ScrollView>
  {canCreate && !hasNoData ? <PlanAddButton section="goals" onPress={createGoal} /> : null}
  </>;
};
export default GoalsList;
const styles = StyleSheet.create({ container: { flex: 1 }, content: { paddingHorizontal: 0, paddingTop: 8, paddingBottom: planAddListPadding }, offline: { marginTop: 16 }, section: { gap: 12, marginTop: 24 }, list: { gap: 12 }, skeletons: { gap: 16, padding: 24 } });
