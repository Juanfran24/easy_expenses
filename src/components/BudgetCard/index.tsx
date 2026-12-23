import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Typography from "../Typography";
import { FlexBox } from "../FlexBox";
import { FlexBetween } from "../FlexBox/FlexBetween";
import { IconButton } from "../IconButton";
import StatusBadge, { StatusBadgeTone } from "../StatusBadge";
import { color } from "@/src/shared/theme/colors";
import { CurrencyCode } from "@/src/domain/money";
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
  const expectedPacePercent = Math.round(progress.expectedPaceRatio * 100);
  const barWidth = `${Math.min(progress.progressRatio, 1) * 100}%` as `${number}%`;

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
          {`Llevas ${money(progress.spentMinor, currency)}`}
        </Typography.P4.Regular>
        <StatusBadge label={budgetRemainingText(progress.remainingMinor, (minor) => money(minor, currency))} tone={status.tone} icon={status.icon} />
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
        {`${progressPercent}% del límite`}
      </Typography.P4.Regular>

      <FlexBox style={styles.details}>
        <Typography.P4.Regular styles={{ color: color.textSecondary }}>
          {`Límite: ${money(limitMinor, currency)}`}
        </Typography.P4.Regular>
        <Typography.P4.Regular styles={{ color: color.textSecondary }}>
          {`Ritmo esperado: ${expectedPacePercent}% - Proyección: ${money(progress.projectedSpentMinor, currency)}`}
        </Typography.P4.Regular>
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
      accessibilityLabel={`Ver movimientos de ${title}`}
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
