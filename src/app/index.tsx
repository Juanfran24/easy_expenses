import React, { useCallback, useEffect, useRef, useState } from "react";
import { useFonts } from "expo-font";
// One import per weight: the package index would bundle all fourteen files.
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar, View } from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { AppProvider } from "../context";
import RootLayout from "../layout";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useAuth } from "../context/AuthContext/useAuth";
import { QueryProvider } from "../data/react-query/QueryProvider";
import { ThemeProvider } from "../shared/theme/ThemeProvider";
import { darkTheme } from "../shared/theme/semantic";
import { fonts } from "../shared/theme/typography";
import { configureNotificationHandler } from "../features/notifications/notificationSetup";
import { startHiddenAmounts } from "../features/hidden-amounts/persistence";
import { LaunchSplash } from "../components/LaunchSplash";
import { AppDialogHost } from "../components/AppDialog";
import { SuccessNoticeHost, SuccessNoticeProvider } from "../components/SuccessNotice";

// SplashScreen.preventAutoHideAsync is called in index.js, before this file loads.

const navigationTheme = {
  ...DarkTheme,
  colors: {
    primary: darkTheme.colors.brandPrimary,
    background: darkTheme.colors.surfaceBase,
    card: darkTheme.colors.surfaceCard,
    text: darkTheme.colors.textPrimary,
    border: darkTheme.colors.borderSubtle,
    notification: darkTheme.colors.danger,
  },
};

export default function App() {
  const [loaded, error] = useFonts({
    [fonts.regular]: Figtree_400Regular,
    [fonts.semibold]: Figtree_600SemiBold,
    [fonts.bold]: Figtree_700Bold,
  });

  useEffect(() => {
    configureNotificationHandler();
  }, []);

  useEffect(startHiddenAmounts, []);

  if (!loaded && !error) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: darkTheme.colors.surfaceBase }}
    >
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
          <QueryProvider>
            <ThemeProvider>
              <AppProvider>
                <AppGate />
              </AppProvider>
            </ThemeProvider>
          </QueryProvider>
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function AppGate() {
  const { isLoading: isLoadingSignIn } = useAuth();
  const [showIntro, setShowIntro] = useState(true);
  const nativeHidden = useRef(false);
  const finishIntro = useCallback(() => setShowIntro(false), []);
  const revealIntro = useCallback(() => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: darkTheme.colors.surfaceBase }}>
      <StatusBar barStyle="light-content" backgroundColor={darkTheme.colors.surfaceBase} />
      {!isLoadingSignIn ? (
        <SuccessNoticeProvider>
          <NavigationContainer theme={navigationTheme}>
            <RootLayout introVisible={showIntro} />
          </NavigationContainer>
          <SuccessNoticeHost />
          <AppDialogHost />
        </SuccessNoticeProvider>
      ) : null}
      {showIntro ? <LaunchSplash ready={!isLoadingSignIn} onLayout={revealIntro} onFinished={finishIntro} /> : null}
    </View>
  );
}
