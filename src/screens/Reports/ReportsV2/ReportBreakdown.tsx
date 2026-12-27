import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { CurrencyCode } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { previousPeriodKey } from "@/src/features/home/buildDashboard";
import { budgetRemainingText } from "@/src/features/budgets/budgetRemainingText";
import type { ReportBudgetComparisonEntry, ReportCategoryBreakdownEntry, ReportSummary } from "@/src/features/reports/buildReportSummary";
import { radius } from "@/src/shared/theme/radius";
import { darkTheme } from "@/src/shared/theme/semantic";
import { monthName, shortMonthName } from "@/src/utils/dateFormat";

type Filters = { categoryId?: string; costNature?: "fixed" | "variable" };
type IconName = React.ComponentProps<typeof MaterialIcons>["name"];
const { colors } = darkTheme;
const INITIAL_CATEGORY_COUNT = 5;

function Row({ children, onPress, hint, last }: { children: React.ReactNode; onPress?: () => void; hint?: string; last?: boolean }) {
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.row, last && styles.last, pressed && styles.pressed]}>
      {children}
      <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} importantForAccessibility="no" />
    </Pressable>
  ) : <View style={[styles.row, last && styles.last]}>{children}</View>;
}

export function SpendingBreakdown({ report, currency, onDrillDown }: {
  report: ReportSummary;
  currency: CurrencyCode;
  onDrillDown?: (filters: Filters) => void;
}) {
  const money = useMoneyFormat();
  const [expanded, setExpanded] = useState(false);
  const { categoryBreakdown, costNature, flow } = report;
  const total = flow.current.expenseMinor;
  if (!total) return null;
  const visible = expanded ? categoryBreakdown : categoryBreakdown.slice(0, INITIAL_CATEGORY_COUNT);
  const previousMonth = shortMonthName(previousPeriodKey(report.periodKey));
  // Without any expense last month there is nothing to compare with.
  const change = ({ amountMinor, previousAmountMinor }: ReportCategoryBreakdownEntry) => {
    if (!flow.previous.expenseMinor) return undefined;
    if (!previousAmountMinor) return `Sin gastos en ${previousMonth}`;
    const delta = amountMinor - previousAmountMinor;
    return delta === 0 ? `Igual que en ${previousMonth}` : `${money(Math.abs(delta), currency)} ${delta > 0 ? "más" : "menos"} que en ${previousMonth}`;
  };
  const costs = ([
    { key: "fixed", label: "Gastos que se repiten", only: "Todo se repite", amount: costNature.fixedMinor, color: colors.textPrimary },
    { key: "variable", label: "Día a día", only: "Nada se repite", amount: costNature.variableMinor, color: colors.borderControl },
  ] as const).filter((item) => item.amount > 0);

  return (
    <>
      <View>
        <Typography.TitleMedium accessibilityRole="header">En qué gastaste</Typography.TitleMedium>
        {visible.map((entry) => {
          const open = onDrillDown && entry.categoryId !== "uncategorized" ? () => onDrillDown({ categoryId: entry.categoryId }) : undefined;
          const percent = entry.percentOfExpense ?? 0;
          return (
            <Row key={entry.categoryId} onPress={open} hint="Ver movimientos de esta categoría">
              <View style={styles.icon} importantForAccessibility="no-hide-descendants">
                <MaterialIcons name={entry.icon as IconName} size={22} color={colors.textPrimary} />
              </View>
              <View style={styles.copy}>
                <View style={styles.line}>
                  <Typography.BodyMedium styles={styles.name}>{entry.categoryName}</Typography.BodyMedium>
                  <Typography.LabelLarge styles={styles.amount}>{money(entry.amountMinor, currency)}</Typography.LabelLarge>
                </View>
                <View style={styles.rail} importantForAccessibility="no-hide-descendants">
                  <View style={[styles.fill, { width: `${entry.amountMinor / total * 100}%` }]} />
                </View>
                <View style={styles.line}>
                  <Typography.Caption styles={[styles.muted, styles.name]}>{change(entry) ?? ""}</Typography.Caption>
                  <Typography.Caption styles={styles.muted}>
                    {percent === 0 && entry.amountMinor > 0 ? "Menos del 1 %" : `${percent} %`}
                  </Typography.Caption>
                </View>
              </View>
            </Row>
          );
        })}
        {categoryBreakdown.length > INITIAL_CATEGORY_COUNT ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            <Typography.LabelLarge styles={styles.accent}>{expanded ? "Mostrar menos" : `Ver todas las categorías (${categoryBreakdown.length})`}</Typography.LabelLarge>
          </Pressable>
        ) : null}
        <View style={[styles.line, styles.nature]}>
          <Typography.BodyMedium styles={styles.name}>¿Qué tanto se repite?</Typography.BodyMedium>
          {costs.length === 1 ? <Typography.Caption styles={styles.muted}>{costs[0].only}</Typography.Caption> : null}
        </View>
        {costs.length > 1 ? (
          <>
            <View style={styles.ribbon} importantForAccessibility="no-hide-descendants">
              {costs.map((item) => <View key={item.key} style={{ flex: item.amount / total, backgroundColor: item.color }} />)}
            </View>
            {costs.map((item) => {
              const nature = item.key;
              const open = onDrillDown ? () => onDrillDown({ costNature: nature }) : undefined;
              return (
                <Row key={nature} onPress={open} hint={`Ver movimientos: ${item.label.toLowerCase()}`}>
                  <View style={[styles.dot, { backgroundColor: item.color }]} importantForAccessibility="no" />
                  <View style={[styles.line, styles.copy]}>
                    <Typography.BodyMedium styles={styles.name}>{item.label}</Typography.BodyMedium>
                    <Typography.LabelLarge styles={styles.amount}>{money(item.amount, currency)}</Typography.LabelLarge>
                  </View>
                </Row>
              );
            })}
          </>
        ) : null}
        <Typography.Caption styles={styles.note}>Sale de tus pagos programados que se repiten.</Typography.Caption>
      </View>
    </>
  );
}

function BudgetEntry({ entry: { budget, categoryName, progress } }: { entry: ReportBudgetComparisonEntry }) {
  const money = useMoneyFormat();
  const amount = (value: number) => money(value, budget.currency);
  const isOver = progress.status === "exceeded";
  const atRisk = progress.status === "atRisk";
  const spent = `Llevas ${amount(progress.spentMinor)}`;
  const limit = `Límite: ${amount(budget.limitMinor)}`;
  // Once exceeded, the whole bar is what was spent and the cut shows where the limit was.
  const limitShare = isOver ? budget.limitMinor / progress.spentMinor * 100 : 0;
  const atLimit = progress.remainingMinor === 0;
  const status = {
    text: budgetRemainingText(progress.remainingMinor, amount),
    icon: isOver ? "error-outline" : atRisk || atLimit ? "warning-amber" : undefined,
    color: isOver ? colors.expense : atRisk || atLimit ? colors.warning : colors.textMuted,
  } as const;
  return (
    <View style={styles.copy}>
      <View style={styles.line}>
        <Typography.LabelLarge styles={styles.name}>{budget.scope === "total" ? "Presupuesto total" : categoryName}</Typography.LabelLarge>
        <View style={styles.status}>
          {status.icon ? <MaterialIcons name={status.icon} size={16} color={status.color} importantForAccessibility="no" /> : null}
          <Typography.Caption styles={{ color: status.color, flexShrink: 1 }}>{status.text}</Typography.Caption>
        </View>
      </View>
      {isOver ? (
        <>
          <View style={styles.overBar} importantForAccessibility="no-hide-descendants">
            <View testID={`budget-limit-${budget.id}`} style={{ width: `${limitShare}%`, backgroundColor: colors.textMuted }} />
            <View style={{ flex: 1, backgroundColor: colors.expenseFill }} />
          </View>
          {/* The label ends under the cut; a very low limit still needs room for its text. */}
          <View style={{ width: `${Math.max(limitShare, 60)}%`, alignItems: "flex-end" }}>
            <Typography.Caption styles={[styles.muted, styles.amount]}>{limit}</Typography.Caption>
          </View>
          <Typography.Caption styles={[styles.text, styles.amount]}>{spent}</Typography.Caption>
        </>
      ) : (
        <>
          <View style={[styles.rail, styles.railOnCard]} importantForAccessibility="no-hide-descendants">
            <View style={[styles.fill, { width: `${Math.min(1, Math.max(0, progress.progressRatio)) * 100}%` }, atRisk && { backgroundColor: colors.warning }]} />
          </View>
          <View style={styles.line}>
            <Typography.Caption styles={[styles.text, styles.amount]}>{spent}</Typography.Caption>
            <Typography.Caption styles={[styles.muted, styles.amount]}>{limit}</Typography.Caption>
          </View>
        </>
      )}
    </View>
  );
}

export function BudgetCheck({ periodKey, entries, onPlan, onDrillDown }: {
  periodKey: string;
  entries: ReportBudgetComparisonEntry[];
  onPlan: () => void;
  onDrillDown?: (filters: Filters) => void;
}) {
  return (
    <View style={styles.section}>
      <Typography.TitleMedium accessibilityRole="header">Presupuestos</Typography.TitleMedium>
      {entries.length ? (
        <View style={styles.card}>
          {entries.map((entry, index) => {
            const { budget } = entry;
            const open = onDrillDown && (budget.scope === "total" || budget.categoryId)
              ? () => onDrillDown(budget.scope === "category" ? { categoryId: budget.categoryId } : {})
              : undefined;
            return <Row key={budget.id} last={index === entries.length - 1} onPress={open} hint="Ver movimientos de este presupuesto"><BudgetEntry entry={entry} /></Row>;
          })}
        </View>
      ) : (
        <Typography.BodyMedium styles={styles.muted}>{`Sin presupuestos en ${monthName(periodKey)}.`}</Typography.BodyMedium>
      )}
      <Pressable accessibilityRole="button" onPress={onPlan} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Typography.LabelMedium styles={styles.accent}>Ver presupuestos en Plan</Typography.LabelMedium>
        <MaterialIcons name="chevron-right" size={18} color={colors.textPrimary} importantForAccessibility="no" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  card: { backgroundColor: colors.surfaceCard, paddingHorizontal: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderDefault },
  last: { borderBottomWidth: 0 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceElevated },
  copy: { flex: 1, minWidth: 0, gap: 6 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, rowGap: 2 },
  name: { flexShrink: 1 },
  amount: { fontVariant: ["tabular-nums"], flexShrink: 1 },
  text: { color: colors.textPrimary },
  muted: { color: colors.textMuted },
  note: { color: colors.textMuted, marginTop: 4 },
  accent: { color: colors.textPrimary, textDecorationLine: "underline", flexShrink: 1 },
  status: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  rail: { height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: colors.surfaceElevated },
  railOnCard: { backgroundColor: colors.surfaceBase },
  fill: { height: "100%", borderRadius: 3, backgroundColor: colors.textMuted },
  overBar: { height: 8, flexDirection: "row", gap: 2, borderRadius: 4, overflow: "hidden" },
  nature: { minHeight: 56, alignContent: "center" },
  ribbon: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  action: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", minHeight: 48, gap: 4 },
  pressed: { opacity: 0.65 },
});
