import React, { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, StyleSheet, UIManager } from "react-native";
import { launchBrand } from "../components/LaunchSplash/brand";

type LottieView = typeof import("lottie-react-native").default;

function findAnimationView(): LottieView | null {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return null;
  try {
    // Check the Fabric registry before evaluating Lottie's native view spec.
    // An older development client can load this JS with just the static mark.
    if (!UIManager.hasViewManagerConfig("LottieAnimationView")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro must evaluate this only after the native check.
    return (require("lottie-react-native") as typeof import("lottie-react-native")).default;
  } catch {
    return null;
  }
}

const source = require("./workspace-halo.json");
const haloSize = 232;
const haloOffset = (launchBrand.markSize - haloSize) / 2;

export function WorkspaceHalo() {
  const [AnimationView, setAnimationView] = useState<LottieView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const update = (reduced: boolean) => {
      if (!active) return;
      const view = reduced === false ? findAnimationView() : null;
      setAnimationView(() => view);
    };
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (reduced) => {
      receivedChange = true;
      update(reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!receivedChange) update(reduced);
    }, () => {
      // Keep the mark static if the system preference could not be read.
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  if (!AnimationView || failed) return null;
  return (
    <AnimationView
      source={source}
      style={styles.halo}
      autoPlay
      loop
      enableSafeModeAndroid
      onAnimationFailure={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  halo: { position: "absolute", top: haloOffset, left: haloOffset, width: haloSize, height: haloSize },
});
