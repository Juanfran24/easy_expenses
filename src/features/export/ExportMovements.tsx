import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { DateTimeField } from "@/src/components/DateTimeField";
import { PeriodStepper } from "@/src/components/PeriodStepper";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import Typography from "@/src/components/Typography";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import type { Account } from "@/src/models/Account";
import type { Space } from "@/src/models/Space";
import type { SpaceCategory } from "@/src/models/SpaceCategory";
import { darkTheme, immersiveChrome } from "@/src/shared/theme/semantic";
import { classifyLoadError, dateKeyInTimeZone } from "@/src/utils";
import { formatMonth } from "@/src/utils/dateFormat";
import { buildMovementsExport, monthRange, yearRange } from "./buildMovementsExport";
import { canSaveToDevice, clearSharedExports, saveWorkbook, shareWorkbook } from "./deliverFile";
import { buildXlsx } from "./xlsx";

const { colors } = darkTheme;
const MODES = [
  { value: "month", label: "Mes" },
  { value: "year", label: "Año" },
  { value: "range", label: "Rango" },
] as const;
type Mode = (typeof MODES)[number]["value"];

const shiftMonth = (periodKey: string, offset: number) => {
  const [year, month] = periodKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
};

type Source = { space: Pick<Space, "id" | "baseCurrency" | "timezone">; accounts: Account[]; categories: SpaceCategory[]; /** Month on screen when the list was opened from a report or a budget. */ initialMonth?: string };

/** Button of Movimientos and its panel: a period in, an Excel file out. */
export function ExportMovements(props: Source) {
  const [open, setOpen] = useState(false);
  // Large text leaves no room beside the title: the icon stays alone.
  const compact = useWindowDimensions().fontScale > 1.3;
  useEffect(clearSharedExports, []);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Exportar movimientos" onPress={() => setOpen(true)} style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}>
        <View style={[styles.pill, compact && styles.round]}>
          <MaterialCommunityIcons name="file-table-outline" size={20} color={colors.textPrimary} importantForAccessibility="no" />
          {compact ? null : <Typography.LabelMedium>Exportar</Typography.LabelMedium>}
        </View>
      </Pressable>
      {open ? <ExportSheet {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ExportSheet({ space, accounts, categories, initialMonth, onClose }: Source & { onClose: () => void }) {
  const { timezone, baseCurrency } = space;
  // With large text each date takes its own row instead of being cut.
  const { fontScale } = useWindowDimensions();
  const dateStyle = { flexGrow: 1, flexBasis: 150 * fontScale };
  const today = dateKeyInTimeZone(new Date(), timezone);
  const [mode, setMode] = useState<Mode>("month");
  const [month, setMonth] = useState(initialMonth ?? today.slice(0, 7));
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  // Noon in UTC is the same day in the space's zone.
  const [from, setFrom] = useState(() => new Date(`${today.slice(0, 7)}-01T12:00:00Z`));
  const [to, setTo] = useState(() => new Date());
  const [busy, setBusy] = useState<"save" | "share">();
  const [message, setMessage] = useState<string>();
  const working = useRef(false);
  const notifySuccess = useSuccessNotice();

  const range = mode === "month" ? monthRange(month) : mode === "year" ? yearRange(year)
    : { from: dateKeyInTimeZone(from, timezone), to: dateKeyInTimeZone(to, timezone) };
  const reversed = range.from > range.to;
  const change = <Value,>(set: (value: Value) => void) => (value: Value) => { setMessage(undefined); set(value); };

  const run = async (action: "save" | "share") => {
    if (working.current || reversed) return;
    working.current = true; setBusy(action); setMessage(undefined);
    let ready = false;
    try {
      // From the server: without connection the phone could hold only part of the history.
      const transactions = await listTransactions(space.id, undefined, "server");
      const { sheets, decimals, fileName, count } = buildMovementsExport({ transactions, accounts, categories, currency: baseCurrency, timezone, range, todayKey: today });
      if (!count) { setMessage("No hay movimientos en este periodo."); return; }
      const bytes = buildXlsx(sheets, decimals);
      ready = true;
      if (action === "share") { await shareWorkbook(bytes, fileName); onClose(); }
      else if (await saveWorkbook(bytes, fileName)) { onClose(); notifySuccess("Archivo guardado"); }
    } catch (error) {
      setMessage(ready ? (action === "save" ? "No pudimos guardar el archivo. Prueba en otra carpeta o compártelo." : "No pudimos abrir el menú para compartir. Inténtalo de nuevo.")
        : classifyLoadError(error).offline ? "Necesitas conexión para exportar todo tu historial."
        : "No pudimos preparar el archivo. Inténtalo de nuevo.");
    } finally { working.current = false; setBusy(undefined); }
  };

  return (
    <BottomSheet visible title="Exportar a Excel" onClose={onClose} dismissible={!busy}>
      <ScrollView contentContainerStyle={styles.content}>
        <SegmentedTabs label="Periodo" options={MODES} value={mode} onChange={change(setMode)} disabled={!!busy} />
        {mode === "month" ? (
          <View style={styles.stepper}>
            <PeriodStepper unit="Mes" label={formatMonth(month)} onPrevious={busy ? undefined : () => change(setMonth)(shiftMonth(month, -1))}
              onNext={busy || month >= today.slice(0, 7) ? undefined : () => change(setMonth)(shiftMonth(month, 1))} />
          </View>
        ) : mode === "year" ? (
          <View style={styles.stepper}>
            <PeriodStepper unit="Año" label={String(year)} onPrevious={busy ? undefined : () => change(setYear)(year - 1)}
              onNext={busy || year >= Number(today.slice(0, 4)) ? undefined : () => change(setYear)(year + 1)} />
          </View>
        ) : (
          <View style={styles.range}>
            <View style={dateStyle}><DateTimeField label="Desde" value={from} onChange={change(setFrom)} timezone={timezone} disabled={!!busy} /></View>
            <View style={dateStyle}><DateTimeField label="Hasta" value={to} onChange={change(setTo)} timezone={timezone} disabled={!!busy} /></View>
          </View>
        )}
        {reversed || message ? (
          <Typography.BodyMedium accessibilityLiveRegion="polite" styles={{ color: colors.dangerText }}>
            {reversed ? "«Desde» debe ser anterior a «Hasta»." : message}
          </Typography.BodyMedium>
        ) : null}
        <Typography.Caption styles={{ color: colors.textMuted }}>
          Incluye cada movimiento, los totales por categoría y el saldo de las cuentas al cierre: te sirve de apoyo para la declaración de renta. Los montos van completos aunque los tengas ocultos en la app.
        </Typography.Caption>
        <View style={styles.actions}>
          {canSaveToDevice ? <AppButton title="Guardar en el teléfono" onPress={() => run("save")} loading={busy === "save"} disabled={reversed || busy === "share"} /> : null}
          <AppButton title="Compartir" variant={canSaveToDevice ? "secondary" : "primary"} onPress={() => run("share")} loading={busy === "share"} disabled={reversed || busy === "save"} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  // The bottom margin lines it up with the title, which carries more space below than above.
  trigger: { minHeight: 48, justifyContent: "center", marginBottom: 8 },
  pressed: { opacity: 0.6 },
  pill: { height: 40, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 16, borderRadius: 20, borderWidth: 1, borderColor: immersiveChrome.border, backgroundColor: immersiveChrome.surface },
  round: { width: 40, justifyContent: "center", paddingLeft: 0, paddingRight: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 8, gap: 16 },
  stepper: { alignItems: "center" },
  range: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  actions: { gap: 12 },
});
