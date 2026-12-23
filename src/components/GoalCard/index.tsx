import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { GoalProgress } from "@/src/features/goals";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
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
  readOnly?: boolean;
}

const STATUS = {
  paused: { label: "Pausada", tone: "neutral" as const, icon: "pause-circle-outline" as const },
  completed: { label: "Completada", tone: "positive" as const, icon: "check-circle" as const },
  archived: { label: "Archivada", tone: "neutral" as const, icon: "archive" as const },
};
const formatTargetDate = (date: Date) => new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date);

export const GoalCard = ({ goal, progress, onPress, onEditPress, readOnly = false }: GoalCardProps) => {
  const money = useMoneyFormat();
  const theme = useTheme();
  const barWidth = `${Math.min(Math.max(progress.progressRatio, 0), 1) * 100}%` as `${number}%`;
  const contributionsLabel = readOnly ? "Ver aportes" : "Ver y añadir aportes";

  const content = (
    <>
      <FlexBetween>
        <FlexBox style={styles.titleRow}>
          <View style={[styles.icon, { backgroundColor: theme.colors.surfaceSubtle }]}>
            <MaterialIcons name={goal.icon as MaterialIconName} size={24} color={theme.colors.brandText} />
          </View>
          <Typography.TitleSmall numberOfLines={1} ellipsizeMode="tail" styles={{ color: theme.colors.textPrimary }}>
            {goal.name}
          </Typography.TitleSmall>
        </FlexBox>
        {onEditPress ? (
          <IconButton name="edit" size={20} onPress={onEditPress} accessibilityLabel={`Editar meta ${goal.name}`} />
        ) : null}
      </FlexBetween>
      {goal.status !== "active" ? (
        <View style={styles.badge}>
          <StatusBadge {...STATUS[goal.status]} />
        </View>
      ) : null}
      <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceSubtle }]}>
        <View style={[styles.progressFill, { width: barWidth, backgroundColor: theme.colors.brandPrimary }]} />
      </View>
      <Typography.Caption styles={[styles.detail, { color: theme.colors.textSecondary }]}>
        {`Aportado: ${money(progress.contributedMinor, goal.currency)} de ${money(goal.targetAmountMinor, goal.currency)}`}
      </Typography.Caption>
      {!progress.isComplete ? (
        <Typography.Caption styles={[styles.detail, { color: theme.colors.textMuted }]}>
          {`Faltan: ${money(progress.remainingMinor, goal.currency)}`}
        </Typography.Caption>
      ) : null}
      {goal.targetDate ? (
        <Typography.Caption styles={[styles.detail, { color: theme.colors.textMuted }]}>
          {`Fecha objetivo: ${formatTargetDate(goal.targetDate)}`}
        </Typography.Caption>
      ) : null}
    </>
  );

  const cardStyle = [
    styles.card,
    {
      backgroundColor: theme.colors.surfaceCard,
      borderColor: theme.colors.borderSubtle,
      borderWidth: 1,
    },
  ];

  return onPress ? (
    <View style={cardStyle}>
      {content}
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${contributionsLabel} de ${goal.name}`} style={({ pressed }) => [styles.contribute, { backgroundColor: theme.colors.brandSubtle, opacity: pressed ? 0.7 : 1 }]}>
        <Typography.LabelMedium styles={{ color: theme.colors.brandText }}>{`${contributionsLabel} →`}</Typography.LabelMedium>
      </Pressable>
    </View>
  ) : (
    <View style={cardStyle}>{content}</View>
  );
};

export default GoalCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    paddingVertical: spacing[16],
    paddingHorizontal: spacing[16],
    borderCurve: "continuous",
  },
  contribute: { minHeight: 48, borderRadius: 12, paddingHorizontal: 12, justifyContent: "center", marginTop: 12 },
  titleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    alignSelf: "flex-start",
    marginTop: spacing[8],
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.full,
    marginTop: spacing[12],
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    borderRadius: radius.full,
  },
  detail: {
    marginTop: spacing[6],
  },
});
