import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { FinanceFormScaffold, financeFormBottomPadding } from "../FinanceFormScaffold";
import { ScreenBackHeader } from "../ScreenBackHeader";
import Typography from "../Typography";
import { darkTheme } from "@/src/shared/theme/semantic";

const { colors } = darkTheme;

interface PlanningFormProps {
  title: string;
  description?: string;
  onBack: () => void;
  /** What the form is about, below its title. */
  header?: React.ReactNode;
  amount?: React.ReactNode;
  amountError?: string;
  emblem?: { icon: React.ComponentProps<typeof MaterialIcons>["name"]; color: string };
  submit?: React.ReactNode;
  refreshControl?: React.ComponentProps<typeof FinanceFormScaffold>["refreshControl"];
  scrollRef?: React.RefObject<ScrollView | null>;
  scrollEvents?: React.ComponentProps<typeof FinanceFormScaffold>["scrollEvents"];
  extraScrollPaddingBottom?: number;
  children: React.ReactNode;
}

export function PlanningForm({ title, description, onBack, header, amount, amountError, emblem, submit, refreshControl, scrollRef, scrollEvents, extraScrollPaddingBottom = 0, children }: PlanningFormProps) {
  const ownScrollRef = useRef<ScrollView>(null);
  const formScrollRef = scrollRef ?? ownScrollRef;
  const amountTop = useRef(0);
  useEffect(() => {
    if (amountError) formScrollRef.current?.scrollTo({ y: Math.max(0, amountTop.current - 12), animated: false });
  }, [amountError, formScrollRef]);

  return (
    <FinanceFormScaffold
      scroll
      scrollRef={formScrollRef}
      scrollEvents={scrollEvents}
      contentContainerStyle={extraScrollPaddingBottom
        ? { paddingBottom: financeFormBottomPadding + extraScrollPaddingBottom }
        : undefined}
      footer={submit}
      refreshControl={refreshControl}
    >
      <ScreenBackHeader title={title} onBack={onBack} />
      {description ? <Typography.BodyMedium styles={styles.description}>{description}</Typography.BodyMedium> : null}
      {header}
      {amount ? (
        <View onLayout={(event) => { amountTop.current = event.nativeEvent.layout.y; }}>
          {emblem ? (
            <View style={styles.emblem} importantForAccessibility="no-hide-descendants">
              <MaterialIcons name={emblem.icon} size={21} color={emblem.color} />
            </View>
          ) : null}
          {amount}
        </View>
      ) : null}
      <View style={styles.body}>{children}</View>
    </FinanceFormScaffold>
  );
}

export function PlanFormGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Typography.TitleMedium accessibilityRole="header" styles={styles.title}>{title}</Typography.TitleMedium>
      {children}
    </View>
  );
}

export function OptionalFields({ title, hint, children, initiallyOpen = false }: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  initiallyOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  return (
    <View style={styles.optional}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={hint} accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}>
        <View style={styles.triggerCopy}>
          <Typography.LabelLarge styles={styles.title}>{title}</Typography.LabelLarge>
          {hint ? <Typography.Caption styles={styles.description}>{hint}</Typography.Caption> : null}
        </View>
        <MaterialIcons name={expanded ? "expand-less" : "expand-more"} size={22} color={colors.brandText} importantForAccessibility="no" />
      </Pressable>
      {expanded ? <View style={styles.fields}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary },
  description: { color: colors.textSecondary },
  emblem: { alignSelf: "center", width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandSubtle, alignItems: "center", justifyContent: "center" },
  body: { gap: 24 },
  group: { gap: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderDefault },
  optional: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderDefault, borderRadius: 16, backgroundColor: colors.surfaceCard },
  trigger: { minHeight: 56, flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  triggerCopy: { flex: 1, gap: 4 },
  fields: { gap: 16, paddingHorizontal: 14, paddingBottom: 16 },
  pressed: { opacity: 0.7 },
});
