import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 24 } };

export const withAuthSafeArea = (screen: React.ReactElement) =>
  <SafeAreaProvider initialMetrics={metrics}>{screen}</SafeAreaProvider>;
