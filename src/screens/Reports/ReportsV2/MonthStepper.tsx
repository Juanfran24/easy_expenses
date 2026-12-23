import React from "react";
import { View } from "react-native";
import { PeriodStepper } from "@/src/components/PeriodStepper";
import { monthLabel } from "@/src/components/ReportTrendChart/monthLabel";
import { formatMonth } from "@/src/utils/dateFormat";

/** The only month control in Reportes. */
export function MonthStepper({ periodKey, onPrevious, onNext }: { periodKey: string; onPrevious?: () => void; onNext?: () => void }) {
  return (
    <View style={{ marginRight: -12 }}>
      <PeriodStepper unit="Mes" label={formatMonth(periodKey)} spokenLabel={monthLabel(periodKey)} onPrevious={onPrevious} onNext={onNext} />
    </View>
  );
}
