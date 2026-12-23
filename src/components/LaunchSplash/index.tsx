import { APP_NAME } from "@/src/config/brand";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Image, StatusBar, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { launchBrand } from "./brand";

interface LaunchSplashProps {
  ready: boolean;
  onLayout: () => void;
  onFinished: () => void;
}

const BRAND_READING_MS = 1400;

/** Native mark → readable brand reveal → app. Loading and brand time overlap. */
export function LaunchSplash({ ready, onLayout, onFinished }: LaunchSplashProps) {
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(1)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [laidOut, setLaidOut] = useState(false);
  const [brandReadable, setBrandReadable] = useState(false);

  useEffect(() => {
    if (!laidOut) return;
    const timer = setTimeout(() => setBrandReadable(true), BRAND_READING_MS);
    return () => clearTimeout(timer);
  }, [laidOut]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReduceMotion(value); }).catch(() => { if (mounted) setReduceMotion(true); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion === null) return;
    const animation = Animated.timing(reveal, { toValue: 1, duration: reduceMotion ? 0 : 520, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, reveal]);

  useEffect(() => {
    if (!ready || !brandReadable || reduceMotion === null) return;
    const animation = Animated.timing(opacity, { toValue: 0, duration: reduceMotion ? 0 : 260, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) onFinished(); });
    return () => animation.stop();
  }, [ready, brandReadable, reduceMotion, opacity, onFinished]);

  return <Animated.View onLayout={() => { setLaidOut(true); onLayout(); }} style={[styles.overlay, { opacity }]} accessibilityViewIsModal accessible accessibilityLabel={ready ? `${APP_NAME}, listo` : `${APP_NAME}, preparando tu sesión`}>
    <StatusBar barStyle="light-content" backgroundColor={launchBrand.background} />
    <LinearGradient colors={launchBrand.gradient} locations={launchBrand.locations} style={StyleSheet.absoluteFill} />
    <View style={styles.mark}><Image source={launchBrand.mark} style={styles.image} resizeMode="contain" accessible={false} /></View>
    <Animated.View style={[styles.wordmark, { transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      <Text style={styles.name}>easy<Text style={styles.nameLight}> expenses</Text></Text>
      <Text style={styles.tagline}>TU DINERO, EN CLARO.</Text>
    </Animated.View>
    <View style={[styles.footer, { bottom: Math.max(insets.bottom, 20) + 20 }]}>
      <View style={styles.loading}>
        {!ready && reduceMotion === false ? <ActivityIndicator size="small" color={launchBrand.mint} /> : null}
        <Text style={styles.loadingText}>{ready ? "Todo listo" : "Preparando tu sesión"}</Text>
      </View>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: launchBrand.background, zIndex: 100 },
  mark: { position: "absolute", top: "50%", left: 0, right: 0, marginTop: -launchBrand.markSize / 2, alignItems: "center" }, image: { width: launchBrand.markSize, height: launchBrand.markSize },
  wordmark: { position: "absolute", top: "50%", left: 24, right: 24, marginTop: 88, alignItems: "center", gap: 16 },
  name: { color: launchBrand.text, fontFamily: "Figtree_SemiBold", fontSize: 28, letterSpacing: -0.6, textAlign: "center" }, nameLight: { fontFamily: "Figtree_Regular" },
  tagline: { color: launchBrand.text, fontFamily: "Figtree_Regular", fontSize: 14, textAlign: "center" },
  footer: { position: "absolute", left: 24, right: 24, alignItems: "center" },
  loading: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  loadingText: { color: launchBrand.text, fontFamily: "Figtree_Regular", fontSize: 14 },
});
