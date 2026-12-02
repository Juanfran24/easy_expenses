import React, { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FlexBox } from "@/src/components/FlexBox";
import GoalCard from "@/src/components/GoalCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { calculateGoalProgress, useGoalContributions, useGoals } from "@/src/features/goals";
import { serializeSavingsGoal, GoalStatus } from "@/src/models/SavingsGoal";
import { classifyLoadError, Navigation } from "@/src/utils";

const SECTIONS: { status: Exclude<GoalStatus, "archived">; label: string }[] = [{ status: "active", label: "Activas" }, { status: "paused", label: "Pausadas" }, { status: "completed", label: "Completadas" }];
const GoalsList = () => {
  const navigation = Navigation(); const [refreshing, setRefreshing] = useState(false);
  const goalsQuery = useGoals(); const contributionsQuery = useGoalContributions();
  const goals = useMemo(() => goalsQuery.data ?? [], [goalsQuery.data]);
  const contributions = useMemo(() => contributionsQuery.data ?? [], [contributionsQuery.data]);
  const loadError = goalsQuery.error ?? contributionsQuery.error; const hasNoData = goals.length === 0;
  const isInitialLoading = (goalsQuery.isLoading || contributionsQuery.isLoading) && hasNoData && !loadError;
  const { offline, message } = loadError ? classifyLoadError(loadError) : { offline: false, message: "" };
  const refetchAll = useCallback(async () => { await Promise.all([goalsQuery.refetch(), contributionsQuery.refetch()]); }, [goalsQuery, contributionsQuery]);
  const handleRefresh = useCallback(async () => { setRefreshing(true); await refetchAll(); setRefreshing(false); }, [refetchAll]);
  if (loadError && !offline && hasNoData) return <View style={styles.container}><ErrorState message={message} onRetry={refetchAll} /></View>;
  if (isInitialLoading) return <View style={styles.container}><FlexBox style={styles.skeletons}><Skeleton width="50%" height={24} />{[0,1,2].map((i) => <Skeleton key={i} width="100%" height={140} borderRadius={12} />)}</FlexBox></View>;
  return <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary.medium]} progressBackgroundColor={colors.backgrounds.medium} />}>
    <FlexBox style={styles.header}><Typography.H5.SemiBold>Metas de ahorro</Typography.H5.SemiBold><AppButton variant="secondary" title="Agregar meta" onPress={() => navigation.navigate("CreateGoal", undefined)} /></FlexBox>
    {offline ? <View style={styles.offline}><OfflineBanner /></View> : null}
    {hasNoData ? <EmptyState icon="savings" title="Aún no tienes metas de ahorro." description="Agrega una para seguir tu progreso." /> : SECTIONS.map(({ status, label }) => { const items = goals.filter((goal) => goal.status === status); if (!items.length) return null; return <FlexBox key={status} style={styles.section}><Typography.H6.SemiBold>{label}</Typography.H6.SemiBold><FlexBox style={styles.list}>{items.map((goal) => <GoalCard key={goal.id} goal={goal} progress={calculateGoalProgress(goal, contributions)} onPress={() => navigation.navigate("GoalContributions", { goalId: goal.id })} onEditPress={() => navigation.navigate("CreateGoal", { goal: serializeSavingsGoal(goal) })} />)}</FlexBox></FlexBox>; })}
  </ScrollView>;
};
export default GoalsList;
const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.backgrounds.base }, content: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 110 }, header: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }, offline: { marginTop: 16 }, section: { gap: 12, marginTop: 24 }, list: { gap: 12 }, skeletons: { gap: 16, padding: 24 } });
