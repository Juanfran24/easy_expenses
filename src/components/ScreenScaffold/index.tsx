import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControlProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color } from "@/src/shared/theme/colors";
import { screenPaddingHorizontal, spacing } from "@/src/shared/theme/spacing";

interface ScreenScaffoldProps {
  children: React.ReactNode;
  // Anexo §6.1: "scroll opcional" — default false, la mayoría de pantallas
  // con listas propias (FlatList) ya scrollean por su cuenta.
  scroll?: boolean;
  scrollRef?: React.Ref<ScrollView>;
  scrollEvents?: Pick<React.ComponentProps<typeof ScrollView>, "onLayout" | "onScroll" | "onContentSizeChange" | "scrollEventThrottle">;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  horizontalPadding?: number;
  // S-09.4 (anexo §7.1 "pull-to-refresh"): solo tiene efecto con
  // `scroll` — pantallas sin scroll propio (FlatList/SectionList) ya
  // reciben su `RefreshControl` directo en la lista, como TransactionsListV2.
  refreshControl?: React.ReactElement<RefreshControlProps>;
  topInset?: boolean;
  background?: React.ReactNode;
  showsVerticalScrollIndicator?: boolean;
  showsHorizontalScrollIndicator?: boolean;
}

// Anexo §6.1: "Safe area, fondo, scroll opcional, keyboard avoidance y
// padding responsivo". Solo reserva el inset SUPERIOR: el `SafeAreaView`
// raíz (src/app/index.tsx) ya reserva bottom/left/right para toda la app —
// repetirlos aquí los contaría dos veces (mismo error ya documentado para
// el tab bar en navigation/bottomTab/index.tsx).
export const ScreenScaffold = ({
  children,
  scroll = false,
  scrollRef,
  scrollEvents,
  contentContainerStyle,
  style,
  header,
  footer,
  horizontalPadding: paddingOverride,
  refreshControl,
  topInset = true,
  background,
  showsVerticalScrollIndicator = false,
  showsHorizontalScrollIndicator = false,
}: ScreenScaffoldProps) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontalPadding = paddingOverride ?? (
    width < screenPaddingHorizontal.compactBreakpoint
      ? screenPaddingHorizontal.compact
      : screenPaddingHorizontal.regular
  );

  return (
    <KeyboardAvoidingView
      style={[styles.fill, { paddingTop: topInset ? insets.top : 0 }, style]}
      // Android: se apoya en `windowSoftInputMode` (resize por defecto en
      // Expo/RN) en vez de un `behavior` propio — "height" duplicaría el
      // resize que el sistema ya aplica.
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {background ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>{background}</View> : null}
      {header ? <View style={{ paddingHorizontal: horizontalPadding }}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          {...scrollEvents}
          ref={scrollRef}
          style={[styles.fill, background ? styles.transparent : undefined]}
          contentContainerStyle={[{ paddingHorizontal: horizontalPadding }, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={showsVerticalScrollIndicator}
          showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, background ? styles.transparent : undefined, { paddingHorizontal: horizontalPadding }, contentContainerStyle]}>
          {children}
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingHorizontal: horizontalPadding }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
};

export default ScreenScaffold;

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: color.canvas,
  },
  transparent: { backgroundColor: "transparent" },
  footer: {
    backgroundColor: color.canvas,
    paddingTop: spacing[8],
    paddingBottom: spacing[16],
  },
});
