import React from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { launchBrand } from "@/src/components/LaunchSplash/brand";
import { darkTheme, immersiveGradient } from "@/src/shared/theme/semantic";
import { AppButton } from "../AppButton";
import Typography from "../Typography";

function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <LinearGradient colors={immersiveGradient} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: top + 24 }]}>
        <Image source={launchBrand.mark} style={styles.mark} resizeMode="contain" accessible={false} importantForAccessibility="no" />
        <View style={styles.copy} accessibilityLiveRegion="polite">
          <Typography.TitleLarge accessibilityRole="header" styles={styles.centered}>Algo salió mal</Typography.TitleLarge>
          <Typography.BodyMedium styles={[styles.centered, styles.message]}>
            No pudimos mostrar esta pantalla. Lo que ya guardaste sigue en tu cuenta.
          </Typography.BodyMedium>
        </View>
        <View style={styles.action}><AppButton title="Volver a intentar" onPress={onRetry} /></View>
      </ScrollView>
    </View>
  );
}

interface ErrorBoundaryProps {
  /** Part of the app it protects, for the log. */
  where: string;
  onError?: () => void;
  children: React.ReactNode;
}

/** Only catches errors thrown while rendering or in effects, not in touches or promises. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    // The message can quote amounts or names, so it stays out of the log.
    console.error(`Falló ${this.props.where}: ${error instanceof Error ? error.name : "error desconocido"}.`, info.componentStack);
    this.props.onError?.();
  }

  render() {
    return this.state.failed ? <ErrorScreen onRetry={() => this.setState({ failed: false })} /> : this.props.children;
  }
}

/** `screenLayout` of a navigator: when one screen fails, the others keep working. */
export const screenErrorLayout = ({ children, route }: { children: React.ReactElement; route: { name: string } }) => (
  <ErrorBoundary where={`la pantalla ${route.name}`}>{children}</ErrorBoundary>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: darkTheme.colors.surfaceBase },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingBottom: 24 },
  mark: { width: 110, height: 110 },
  copy: { gap: 8, marginTop: 14, maxWidth: 360 },
  centered: { textAlign: "center" },
  message: { color: darkTheme.colors.textMuted },
  action: { width: "100%", maxWidth: 360, marginTop: 18 },
});
