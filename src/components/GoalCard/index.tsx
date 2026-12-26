import React from "react";
import { StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { GoalProgress } from "@/src/features/goals";
import { suggestedMonthlyMinor } from "@/src/features/goals/suggestedMonthly";
import { SavingsGoal } from "@/src/models/SavingsGoal";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { formatDay } from "@/src/utils/dateFormat";
import { AppButton } from "../AppButton";
import { IconButton } from "../IconButton";
import ProgressBar from "../ProgressBar";
import StatusBadge from "../StatusBadge";
import Typography from "../Typography";

type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];
type GoalSummary = Pick<
  SavingsGoal,
  "id" | "name" | "targetAmountMinor" | "currency" | "targetDate" | "icon" | "color" | "status"
>;

interface GoalCardProps {
  goal: GoalSummary;
  progress: GoalProgress;
  onPress: () => void;
  onEditPress?: () => void;
  readOnly?: boolean;
}

const STATUS = {
  paused: { label: "Pausada", tone: "neutral" as const, icon: "pause-circle-outline" as const },
  completed: { label: "Completada", tone: "positive" as const, icon: "check-circle" as const },
  archived: { label: "Archivada", tone: "neutral" as const, icon: "archive" as const },
};

// 100 % solo cuando está completa, y nunca 0 % si ya hay algo aportado.
const percentText = ({ progressRatio, isComplete }: GoalProgress) => {
  const percent = Math.round(progressRatio * 100);
  if (isComplete) return `${percent} %`;
  return `${Math.min(99, progressRatio > 0 ? Math.max(1, percent) : 0)} %`;
};

const GoalStatus = ({ status }: { status: SavingsGoal["status"] }) =>
  status === "active" ? null : <StatusBadge {...STATUS[status]} />;

const useMissingText = (goal: GoalSummary, progress: GoalProgress) => {
  const money = useMoneyFormat();
  if (progress.isComplete) return undefined;
  const missing = `Faltan ${money(progress.remainingMinor, goal.currency)}`;
  const monthly = goal.status === "active" ? suggestedMonthlyMinor(progress.remainingMinor, goal.targetDate) : null;
  return monthly === null ? missing : `${missing} · unos ${money(monthly, goal.currency)} al mes`;
};

export const GoalCard = ({ goal, progress, onPress, onEditPress, readOnly = false }: GoalCardProps) => {
  const money = useMoneyFormat();
  const missing = useMissingText(goal, progress);
  const canContribute = !readOnly && goal.status === "active";

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <MaterialIcons name={goal.icon as MaterialIconName} size={22} color={goal.color} />
        </View>
        <View style={styles.heading}>
          <Typography.LabelLarge numberOfLines={2} ellipsizeMode="tail">{goal.name}</Typography.LabelLarge>
          {goal.targetDate ? (
            <Typography.Caption styles={styles.muted}>{`Para el ${formatDay(goal.targetDate)}`}</Typography.Caption>
          ) : null}
          <GoalStatus status={goal.status} />
        </View>
        {onEditPress ? (
          <View style={styles.edit}>
            <IconButton name="edit" size={20} color={color.textMuted} onPress={onEditPress} accessibilityLabel={`Editar meta ${goal.name}`} />
          </View>
        ) : null}
      </View>

      <View style={styles.figures}>
        <View style={styles.amounts}>
          <Typography.TitleLarge styles={styles.amount}>{money(progress.contributedMinor, goal.currency)}</Typography.TitleLarge>
          <Typography.Caption styles={styles.muted}>{`de ${money(goal.targetAmountMinor, goal.currency)}`}</Typography.Caption>
        </View>
        <Typography.LabelLarge>{percentText(progress)}</Typography.LabelLarge>
      </View>
      <ProgressBar ratio={progress.progressRatio} color={goal.color} />
      {missing ? <Typography.Caption styles={styles.missing}>{missing}</Typography.Caption> : null}

      <View style={styles.action}>
        <AppButton
          variant="secondary"
          title={canContribute ? "Aportar" : "Ver aportes"}
          accessibilityLabel={canContribute ? `Aportar a ${goal.name}` : `Ver aportes de ${goal.name}`}
          onPress={onPress}
        />
      </View>
    </View>
  );
};

/** Top of the contributions page: which goal it is and how it is going. */
export const GoalHero = ({ goal, progress }: Pick<GoalCardProps, "goal" | "progress">) => {
  const money = useMoneyFormat();
  const missing = useMissingText(goal, progress);
  return (
    <View style={styles.hero}>
      <View style={styles.heroIcon}>
        <MaterialIcons name={goal.icon as MaterialIconName} size={30} color={goal.color} />
      </View>
      <Typography.TitleLarge accessibilityRole="header" styles={styles.centered}>{goal.name}</Typography.TitleLarge>
      <GoalStatus status={goal.status} />
      <Typography.BodyMedium styles={styles.centered}>
        {`Llevas ${money(progress.contributedMinor, goal.currency)} de ${money(goal.targetAmountMinor, goal.currency)}`}
      </Typography.BodyMedium>
      <ProgressBar ratio={progress.progressRatio} color={goal.color} style={styles.heroBar} />
      {missing ? <Typography.Caption styles={[styles.centered, styles.muted]}>{missing}</Typography.Caption> : null}
      {goal.targetDate ? (
        <Typography.Caption styles={[styles.centered, styles.muted]}>{`Para el ${formatDay(goal.targetDate)}`}</Typography.Caption>
      ) : null}
    </View>
  );
};

export default GoalCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.surface,
    borderWidth: 1,
    borderColor: color.borderSubtle,
    padding: spacing[16],
  },
  header: { flexDirection: "row", alignItems: "center", gap: spacing[12] },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: color.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { flex: 1, alignItems: "flex-start" },
  edit: { marginRight: -12 },
  figures: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
    marginTop: spacing[16],
    marginBottom: spacing[8],
  },
  amounts: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: spacing[8] },
  amount: { fontVariant: ["tabular-nums"] },
  muted: { color: color.textMuted },
  missing: { color: color.textSecondary, marginTop: spacing[8] },
  action: { marginTop: spacing[16] },
  hero: { alignItems: "center", gap: spacing[4] },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: color.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing[4],
  },
  // Straight on the background, where the usual track would not show.
  heroBar: { backgroundColor: color.surfaceElevated, alignSelf: "center", width: 220, marginVertical: spacing[8] },
  centered: { textAlign: "center" },
});
