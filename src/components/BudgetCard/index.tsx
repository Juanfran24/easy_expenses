import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "../Typography";
import { IconButton } from "../IconButton";
import ProgressBar from "../ProgressBar";
import StatusBadge, { StatusBadgeTone } from "../StatusBadge";
import { color } from "@/src/shared/theme/colors";
import { immersiveChrome } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { CurrencyCode, describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { BudgetHealthStatus, BudgetProgress } from "@/src/features/budgets";
import { budgetRemainingLabel, budgetRemainingText } from "@/src/features/budgets/budgetRemainingText";

interface BudgetCardProps {
  title: string;
  /** Icon of the category. */
  icon: string;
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
  healthy: { tone: "positive", icon: "check-circle", color: color.positive },
  atRisk: { tone: "warning", icon: "warning", color: color.warning },
  exceeded: { tone: "negative", icon: "error", color: color.negative },
};

export const BudgetCard = ({
  title,
  icon,
  progress,
  limitMinor,
  currency,
  onPress,
  onEditPress,
}: BudgetCardProps) => {
  const money = useMoneyFormat();
  const format = (minor: number) => money(minor, currency);
  const status = STATUS_PRESENTATION[progress.status];
  const percentText = `${Math.round(progress.progressRatio * 100)} %`;
  const spentText = `${format(progress.spentMinor)} de ${format(limitMinor)}`;
  // Solo con el mes en curso: antes de empezar o ya terminado no hay nada que proyectar.
  const monthInProgress = progress.expectedPaceRatio > 0 && progress.expectedPaceRatio < 1;
  const paceText = monthInProgress ? `A este paso, el mes cerraría en ${format(progress.projectedSpentMinor)}` : undefined;

  const content = (
    <>
      <View style={[styles.header, onEditPress ? styles.headerWithEdit : undefined]}>
        <View style={styles.icon}>
          <MaterialIcons name={icon as keyof typeof MaterialIcons.glyphMap} size={22} color={color.textPrimary} />
        </View>
        <Typography.LabelLarge numberOfLines={2} ellipsizeMode="tail" styles={styles.title}>
          {title}
        </Typography.LabelLarge>
      </View>

      <View style={styles.remaining}>
        <StatusBadge label={budgetRemainingLabel(progress.remainingMinor)} tone={status.tone} icon={status.icon} />
        <Typography.TitleLarge styles={[styles.amount, progress.status === "exceeded" && { color: status.color }]}>
          {format(Math.abs(progress.remainingMinor))}
        </Typography.TitleLarge>
      </View>

      <ProgressBar ratio={progress.progressRatio} color={status.color} markLimit />
      <View style={styles.figures}>
        <Typography.Caption styles={styles.spent}>{spentText}</Typography.Caption>
        <Typography.LabelMedium>{percentText}</Typography.LabelMedium>
      </View>

      {paceText ? (
        <View style={styles.pace}>
          <MaterialIcons name="trending-up" size={18} color={color.textMuted} />
          <Typography.Caption styles={styles.paceText}>{paceText}</Typography.Caption>
        </View>
      ) : null}
    </>
  );

  return (
    <View style={styles.card}>
      {onPress ? (
        <TouchableOpacity
          style={styles.content}
          onPress={onPress}
          accessibilityRole="button"
          // The label replaces everything inside, so it repeats what the card shows.
          accessibilityLabel={describeMaskedMoney([
            `Ver movimientos de ${title}`,
            budgetRemainingText(progress.remainingMinor, format),
            `Llevas ${spentText}`,
            `${percentText} del límite`,
            paceText,
          ].filter(Boolean).join(". "))}
        >
          {content}
        </TouchableOpacity>
      ) : <View style={styles.content}>{content}</View>}
      {/* Fuera de la zona de arriba: un botón dentro de otro no lo alcanza el lector de pantalla. */}
      {onEditPress ? (
        <View style={styles.edit}>
          <IconButton
            name="edit"
            size={20}
            color={color.textMuted}
            onPress={onEditPress}
            accessibilityLabel={`Editar presupuesto de ${title}`}
          />
        </View>
      ) : null}
    </View>
  );
};

export default BudgetCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.surface,
    borderWidth: 1,
    borderColor: immersiveChrome.border,
  },
  content: { padding: spacing[16] },
  header: { flexDirection: "row", alignItems: "center", gap: spacing[12] },
  headerWithEdit: { paddingRight: 40 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: color.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { flex: 1 },
  // Alineado con el icono: 48 dp de zona táctil frente a 44 del círculo.
  edit: { position: "absolute", top: 14, right: 4 },
  remaining: { marginTop: spacing[16], marginBottom: spacing[12] },
  amount: { fontVariant: ["tabular-nums"] },
  figures: { flexDirection: "row", alignItems: "center", gap: spacing[12], marginTop: spacing[8] },
  spent: { flex: 1, color: color.textSecondary },
  pace: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[8],
    marginTop: spacing[12],
    paddingTop: spacing[12],
    borderTopWidth: 1,
    borderTopColor: immersiveChrome.border,
  },
  paceText: { flex: 1, color: color.textMuted },
});
