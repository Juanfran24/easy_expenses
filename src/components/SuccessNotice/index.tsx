import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Platform, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { darkTheme } from "@/src/shared/theme/semantic";
import Typography from "../Typography";
import { IconButton } from "../IconButton";

const { colors } = darkTheme;
const ShowNoticeContext = createContext<(message: string) => void>(() => {});
type Notice = { message: string; closing: boolean };
const NoticeContext = createContext<{
  notice?: Notice;
  progress: Animated.Value;
  dismiss: () => void;
} | null>(null);

export function useSuccessNotice() {
  return useContext(ShowNoticeContext);
}

export function SuccessNoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<Notice>();
  const progress = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  const show = useCallback((message: string) => setNotice({ message, closing: false }), []);
  const dismiss = useCallback(() => {
    setNotice((current) => current && !current.closing ? { ...current, closing: true } : current);
  }, []);

  useEffect(() => {
    let active = true;
    const update = (enabled: boolean) => { if (active) reduceMotion.current = enabled; };
    AccessibilityInfo.isReduceMotionEnabled?.().then(update).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.("reduceMotionChanged", update);
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    if (!notice.closing) {
      progress.setValue(0);
      AccessibilityInfo.announceForAccessibility(notice.message);
    }
    const animation = Animated.timing(progress, {
      toValue: notice.closing ? 0 : 1,
      duration: reduceMotion.current ? 0 : notice.closing ? 160 : 200,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start(({ finished }) => {
      if (finished && notice.closing) {
        setNotice((current) => current === notice ? undefined : current);
      }
    });
    const timeout = notice.closing ? undefined : setTimeout(dismiss, 4000);
    return () => {
      clearTimeout(timeout);
      animation.stop();
    };
  }, [dismiss, notice, progress]);

  return (
    <ShowNoticeContext.Provider value={show}>
      <NoticeContext.Provider value={{ notice, progress, dismiss }}>
        {children}
      </NoticeContext.Provider>
    </ShowNoticeContext.Provider>
  );
}

export function SuccessNoticeHost() {
  const context = useContext(NoticeContext);
  const { top } = useSafeAreaInsets();
  if (!context?.notice) return null;
  const { notice, progress, dismiss } = context;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });

  return (
    <Animated.View
      pointerEvents={notice.closing ? "none" : "box-none"}
      accessibilityElementsHidden={notice.closing}
      importantForAccessibility={notice.closing ? "no-hide-descendants" : "auto"}
      style={[styles.region, { top: top + 8, opacity: progress, transform: [{ translateY }] }]}
    >
      <View pointerEvents="box-none" style={styles.notice}>
        <View pointerEvents="none" style={styles.content}>
          <Feather name="check-circle" size={22} color={colors.brandPrimary} importantForAccessibility="no" />
          <Typography.LabelLarge styles={styles.message}>{notice.message}</Typography.LabelLarge>
        </View>
        <IconButton name="close" size={20} onPress={dismiss} accessibilityLabel="Cerrar aviso" />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  region: { position: "absolute", left: 16, right: 16, alignItems: "center", zIndex: 10 },
  notice: {
    width: "100%", maxWidth: 440, flexDirection: "row", alignItems: "center",
    borderWidth: 1, borderColor: colors.brandPrimary, borderRadius: 14, backgroundColor: colors.surfaceElevated,
    paddingLeft: 16, paddingRight: 4,
  },
  content: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  message: { flex: 1 },
});
