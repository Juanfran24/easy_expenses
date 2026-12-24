import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import { IconButton } from "../IconButton";
import StatusBadge, { StatusBadgeTone } from "../StatusBadge";
import { color } from "@/src/shared/theme/colors";
import { CurrencyCode, describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { BudgetHealthStatus, BudgetProgress } from "@/src/features/budgets";
import { budgetRemainingText } from "@/src/features/budgets/budgetRemainingText";

interface BudgetCardProps {
  title: string;
  progress: BudgetProgress;
  limitMinor: number;
  currency: CurrencyCode;
  onPress?: () => void;
  onEditPress?: () => void;
}

const STATUS_PRESENTATION: Record<
  BudgetHealthStatus,
  { tone: StatusBadgeTone; icon: "check-circle" | "warning" | "error"; color: string }
> = {
  healthy: {
    tone: "positive",
    icon: "check-circle",
    color: color.positive,
  },
  atRisk: {
    tone: "warning",
    icon: "warning",
    color: color.warning,
  },
  exceeded: {
    tone: "negative",
    icon: "error",
    color: color.negative,
  },
};

export const BudgetCard = ({
  title,
  progress,
  limitMinor,
  currency,
  onPress,
  onEditPress,
}: BudgetCardProps) => {
  const money = useMoneyFormat();
  const status = STATUS_PRESENTATION[progress.status];
  const progressPercent = Math.round(progress.progressRatio * 100);
  const barWidth = `${Math.min(progress.progressRatio, 1) * 100}%` as `${number}%`;
  const spentText = `Llevas ${money(progress.spentMinor, currency)}`;
  const remainingText = budgetRemainingText(progress.remainingMinor, (minor) => money(minor, currency));
  const percentText = `${progressPercent} % del límite`;
  const limitText = `Límite: ${money(limitMinor, currency)}`;
  // Solo con el mes en curso: antes de empezar o ya terminado no hay nada que proyectar.
  const monthInProgress = progress.expectedPaceRatio > 0 && progress.expectedPaceRatio < 1;
  const paceText = monthInProgress ? `A este paso, el mes cerraría en ${money(progress.projectedSpentMinor, currency)}` : undefined;

  const content = (
    <>
      <FlexBetween>
        <Typography.H6.SemiBold numberOfLines={1} ellipsizeMode="tail">
          {title}
        </Typography.H6.SemiBold>
        {onEditPress ? (
          <IconButton
            name="edit"
            size={20}
            onPress={onEditPress}
            accessibilityLabel={`Editar presupuesto de ${title}`}
          />
        ) : null}
      </FlexBetween>

      <FlexBetween style={styles.amountRow}>
        <Typography.P4.Regular>
          {spentText}
        </Typography.P4.Regular>
        <StatusBadge label={remainingText} tone={status.tone} icon={status.icon} />
      </FlexBetween>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: barWidth, backgroundColor: status.color },
          ]}
        />
      </View>
      <Typography.P4.Regular styles={styles.progressLabel}>
        {percentText}
      </Typography.P4.Regular>

      <FlexBox style={styles.details}>
        <Typography.P4.Regular styles={{ color: color.textSecondary }}>
          {limitText}
        </Typography.P4.Regular>
        {paceText ? (
          <Typography.P4.Regular styles={{ color: color.textSecondary }}>
            {paceText}
          </Typography.P4.Regular>
        ) : null}
      </FlexBox>
    </>
  );

  if (!onPress) {
    return <View style={styles.card}>{content}</View>;
  }

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      // The label replaces everything inside the card, so it repeats what the card shows.
      accessibilityLabel={describeMaskedMoney([`Ver movimientos de ${title}`, spentText, remainingText, percentText, limitText, paceText].filter(Boolean).join(". "))}
    >
      {content}
    </TouchableOpacity>
  );
};

export default BudgetCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  amountRow: {
    marginTop: 10,
    flexWrap: "wrap",
    columnGap: 12,
  },
  progressTrack: {
    backgroundColor: color.surfaceElevated,
    height: 6,
    borderRadius: 3,
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  progressLabel: {
    color: color.textSecondary,
    marginTop: 4,
  },
  details: {
    gap: 4,
    marginTop: 10,
  },
});
