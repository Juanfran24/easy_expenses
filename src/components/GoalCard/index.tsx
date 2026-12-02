import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import colors from "@/src/constants/colors";
import { formatMoney } from "@/src/domain/money";
import { GoalProgress } from "@/src/features/goals";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import { IconButton } from "../IconButton";
import StatusBadge from "../StatusBadge";
import Typography from "../Typography";

type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];
interface GoalCardProps {
  goal: Pick<SavingsGoal, "id" | "name" | "targetAmountMinor" | "currency" | "targetDate" | "icon" | "color" | "status">;
  progress: GoalProgress;
  onPress?: () => void;
  onEditPress?: () => void;
}

const STATUS = {
  paused: { label: "Pausada", tone: "neutral" as const, icon: "pause-circle-outline" as const },
  completed: { label: "Completada", tone: "positive" as const, icon: "check-circle" as const },
  archived: { label: "Archivada", tone: "neutral" as const, icon: "archive" as const },
};
const formatTargetDate = (date: Date) => new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);

export const GoalCard = ({ goal, progress, onPress, onEditPress }: GoalCardProps) => {
  const barWidth = `${Math.min(Math.max(progress.progressRatio, 0), 1) * 100}%` as `${number}%`;
  const content = <>
    <FlexBetween>
      <FlexBox style={styles.titleRow}>
        <View style={styles.icon}>
          <MaterialIcons name={goal.icon as MaterialIconName} size={24} color={goal.color} />
        </View>
        <Typography.H6.SemiBold numberOfLines={1} ellipsizeMode="tail">{goal.name}</Typography.H6.SemiBold>
      </FlexBox>
      {onEditPress ? <IconButton name="edit" size={20} onPress={onEditPress} accessibilityLabel={`Editar meta ${goal.name}`} /> : null}
    </FlexBetween>
    {goal.status !== "active" ? <View style={styles.badge}><StatusBadge {...STATUS[goal.status]} /></View> : null}
    <View style={styles.progressTrack}><View style={[styles.progressFill, { width: barWidth, backgroundColor: goal.color }]} /></View>
    <Typography.P4.Regular styles={styles.detail}>{`Aportado: ${formatMoney(progress.contributedMinor, goal.currency)} de ${formatMoney(goal.targetAmountMinor, goal.currency)}`}</Typography.P4.Regular>
    {!progress.isComplete ? <Typography.P4.Regular styles={styles.detail}>{`Faltan: ${formatMoney(progress.remainingMinor, goal.currency)}`}</Typography.P4.Regular> : null}
    {goal.targetDate ? <Typography.P4.Regular styles={styles.detail}>{`Fecha objetivo: ${formatTargetDate(goal.targetDate)}`}</Typography.P4.Regular> : null}
  </>;
  return onPress ? <TouchableOpacity style={styles.card} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Ver aportes de ${goal.name}`}>{content}</TouchableOpacity> : <View style={styles.card}>{content}</View>;
};
export default GoalCard;

const styles = StyleSheet.create({ card: { backgroundColor: colors.backgrounds.medium, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16 }, titleRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }, icon: { backgroundColor: colors.backgrounds.light, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }, badge: { alignSelf: "flex-start", marginTop: 8 }, progressTrack: { backgroundColor: colors.backgrounds.light, height: 6, borderRadius: 3, marginTop: 12, overflow: "hidden" }, progressFill: { height: 6, borderRadius: 3 }, detail: { color: colors.textsAndIcons.dark, marginTop: 6 } });
