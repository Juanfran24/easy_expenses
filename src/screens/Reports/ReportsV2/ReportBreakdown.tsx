import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Typography from "@/src/components/Typography";
import { CurrencyCode } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import type { ReportBudgetComparisonEntry, ReportSummary } from "@/src/features/reports/buildReportSummary";
import { darkTheme } from "@/src/shared/theme/semantic";

type Filters = { categoryId?: string; costNature?: "fixed" | "variable" };
const { colors } = darkTheme;
const INITIAL_CATEGORY_COUNT = 5;

function Row({ children, onPress, hint }: { children: React.ReactNode; onPress?: () => void; hint?: string }) {
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {children}
    </Pressable>
  ) : <View style={styles.row}>{children}</View>;
}

function Chevron() {
  return <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} importantForAccessibility="no" />;
}

export function SpendingBreakdown({ report, currency, onDrillDown }: {
  report: ReportSummary;
  currency: CurrencyCode;
  onDrillDown?: (filters: Filters) => void;
}) {
  const money = useMoneyFormat();
  const [expanded, setExpanded] = useState(false);
  const { categoryBreakdown, costNature } = report;
  const total = report.flow.current.expenseMinor;
  if (!total) return null;
  const visible = expanded ? categoryBreakdown : categoryBreakdown.slice(0, INITIAL_CATEGORY_COUNT);
  const costs = ([
    { key: "fixed", label: "Fijos", amount: costNature.fixedMinor, color: colors.brandPrimary },
    { key: "variable", label: "Variables", amount: costNature.variableMinor, color: colors.textMuted },
    { key: "uncategorized", label: "Sin clasificar", amount: costNature.uncategorizedMinor, color: colors.borderDefault },
  ] as const).filter((item) => item.amount > 0);

  return (
    <>
      <View style={styles.section}>
        <View style={styles.line}>
          <Typography.TitleMedium accessibilityRole="header">En qué gastaste</Typography.TitleMedium>
          <Typography.Caption styles={styles.secondary}>{categoryBreakdown.length} {categoryBreakdown.length === 1 ? "categoría" : "categorías"}</Typography.Caption>
        </View>
        <Typography.BodyMedium styles={styles.secondary}>
          {onDrillDown ? "Abre una categoría para ver qué movimientos la componen." : "El acceso a movimientos está disponible para el mes actual y el anterior."}
        </Typography.BodyMedium>
        <View>
          {visible.map((entry, index) => {
            const open = onDrillDown && entry.categoryId !== "uncategorized" ? () => onDrillDown({ categoryId: entry.categoryId }) : undefined;
            const percent = entry.percentOfExpense ?? 0;
            return (
              <Row key={entry.categoryId} onPress={open} hint="Ver movimientos de esta categoría">
                <View style={styles.line}>
                  <Typography.BodyMedium styles={styles.name}>{entry.categoryName}</Typography.BodyMedium>
                  <Typography.LabelLarge styles={styles.amount}>{money(entry.amountMinor, currency)}</Typography.LabelLarge>
                  {open ? <Chevron /> : null}
                </View>
                <View style={styles.shareLine}>
                  <View style={[styles.rail, styles.shareRail]} importantForAccessibility="no-hide-descendants">
                    <View style={[styles.fill, { width: `${entry.amountMinor / total * 100}%`, backgroundColor: index === 0 ? colors.brandPrimary : colors.textMuted }]} />
                  </View>
                  <Typography.Caption styles={styles.secondary}>
                    {percent === 0 && entry.amountMinor > 0 ? "Menos del 1 %" : `${percent} %`}
                  </Typography.Caption>
                </View>
              </Row>
            );
          })}
        </View>
        {categoryBreakdown.length > INITIAL_CATEGORY_COUNT ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            <Typography.LabelLarge styles={styles.accent}>{expanded ? "Mostrar menos" : `Ver todas las categorías (${categoryBreakdown.length})`}</Typography.LabelLarge>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <Typography.TitleMedium accessibilityRole="header">Fijos y variables</Typography.TitleMedium>
        <View style={styles.ribbon} importantForAccessibility="no-hide-descendants">
          {costs.map((item) => <View key={item.key} style={{ flex: item.amount / total, backgroundColor: item.color }} />)}
        </View>
        <View>
          {costs.map((item) => {
            const nature = item.key;
            const open = onDrillDown && (nature === "fixed" || nature === "variable") ? () => onDrillDown({ costNature: nature }) : undefined;
            return (
              <Row key={nature} onPress={open} hint={`Ver movimientos: gastos ${item.label.toLowerCase()}`}>
                <View style={styles.line}>
                  <View style={[styles.dot, { backgroundColor: item.color }]} importantForAccessibility="no" />
                  <Typography.BodyMedium styles={styles.name}>{item.label}</Typography.BodyMedium>
                  <Typography.LabelLarge styles={styles.amount}>{money(item.amount, currency)}</Typography.LabelLarge>
                  {open ? <Chevron /> : null}
                </View>
              </Row>
            );
          })}
        </View>
      </View>
    </>
  );
}

export function BudgetCheck({ entries, onPlan, onDrillDown }: {
  entries: ReportBudgetComparisonEntry[];
  onPlan: () => void;
  onDrillDown?: (filters: Filters) => void;
}) {
  const money = useMoneyFormat();
  return (
    <View style={styles.section}>
      <Typography.TitleMedium accessibilityRole="header">Frente al presupuesto</Typography.TitleMedium>
      {entries.length ? (
        <View>
          {entries.map(({ budget, categoryName, progress }) => {
            const open = onDrillDown && (budget.scope === "total" || budget.categoryId)
              ? () => onDrillDown(budget.scope === "category" ? { categoryId: budget.categoryId } : {})
              : undefined;
            const amount = (value: number) => money(value, budget.currency);
            const isOver = progress.status === "exceeded";
            const atRisk = progress.status === "atRisk";
            return (
              <Row key={budget.id} onPress={open} hint="Ver movimientos de este presupuesto">
                <View style={styles.line}>
                  <Typography.LabelLarge styles={styles.name}>{budget.scope === "total" ? "Presupuesto total" : categoryName}</Typography.LabelLarge>
                  <Typography.Caption styles={styles.secondary}>{Math.round(progress.progressRatio * 100)} % del límite</Typography.Caption>
                  {open ? <Chevron /> : null}
                </View>
                <View style={styles.rail} importantForAccessibility="no-hide-descendants">
                  <View style={[styles.fill, { width: `${Math.min(1, Math.max(0, progress.progressRatio)) * 100}%`, backgroundColor: isOver ? colors.danger : atRisk ? colors.warning : colors.brandPrimary }]} />
                </View>
                <Typography.BodyMedium styles={styles.amount}>{amount(progress.spentMinor)} de {amount(budget.limitMinor)}</Typography.BodyMedium>
                <Typography.Caption styles={styles.secondary}>
                  {isOver ? `Excediste el límite en ${amount(Math.abs(progress.remainingMinor))}` : progress.remainingMinor === 0 ? "Alcanzaste el límite" : `Disponible: ${amount(progress.remainingMinor)}${atRisk ? " · En riesgo" : ""}`}
                </Typography.Caption>
              </Row>
            );
          })}
        </View>
      ) : (
        <Typography.BodyMedium styles={styles.secondary}>Sin presupuestos para este periodo.</Typography.BodyMedium>
      )}
      <Pressable accessibilityRole="button" onPress={onPlan} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Typography.LabelLarge styles={styles.accent}>Gestionar presupuestos en Plan</Typography.LabelLarge>
        <MaterialIcons name="arrow-forward" size={18} color={colors.brandText} importantForAccessibility="no" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, backgroundColor: colors.surfaceCard, padding: 16, borderRadius: 20 },
  row: { minHeight: 48, paddingVertical: 12, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderDefault },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  name: { flexGrow: 1, flexBasis: 94, flexShrink: 1 },
  amount: { fontVariant: ["tabular-nums"], flexShrink: 1 },
  secondary: { color: colors.textSecondary },
  accent: { color: colors.brandText, flexShrink: 1 },
  shareLine: { flexDirection: "row", alignItems: "center", gap: 12 },
  shareRail: { flex: 1 },
  rail: { height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: colors.surfaceSubtle },
  fill: { height: "100%", borderRadius: 3 },
  ribbon: { flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden" },
  dot: { width: 10, height: 10, borderRadius: 5 },
  action: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", minHeight: 48, gap: 8 },
  pressed: { opacity: 0.65 },
});
