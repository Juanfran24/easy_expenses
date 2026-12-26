import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  View,
  findNodeHandle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Typography from "../Typography";
import { IconButton } from "../IconButton";
import { color } from "@/src/shared/theme/colors";
import { darkTheme } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { KeyboardViewport } from "@/src/components/KeyboardForm";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  title?: string;
  dismissible?: boolean;
  keyboardAware?: boolean;
  overlay?: React.ReactNode;
  children: React.ReactNode;
  testID?: string;
}

const ANIMATION_MS = 200; // dentro del rango 120-220 ms del anexo §5.5

// Anexo §6.1 ("Selecciones, filtros y acciones móviles; safe area y foco").
// `Modal` ya aísla el contenido del árbol de fondo para VoiceOver/TalkBack;
// esta primitiva añade encima: inset inferior real (§9.2), animación propia
// respetando reducción de movimiento (§5.5) en vez del `animationType`
// nativo (sin control de duración ni de "reduce motion"), y foco inicial en
// el título al abrir.
export const BottomSheet = ({ visible, onClose, onDismiss, title, children, overlay, testID, dismissible = true, keyboardAware = false }: BottomSheetProps) => {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const titleRef = useRef<View>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      setReduceMotion
    );
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      translateY.setValue(1);
      return;
    }
    Animated.timing(translateY, {
      toValue: 0,
      duration: reduceMotion ? 0 : ANIMATION_MS,
      useNativeDriver: true,
    }).start();

    const handle = findNodeHandle(titleRef.current);
    if (handle) {
      const focusTimer = setTimeout(() => AccessibilityInfo.setAccessibilityFocus(handle), 50);
      return () => clearTimeout(focusTimer);
    }
  }, [visible, reduceMotion, translateY]);

  const handleRequestClose = () => {
    if (!dismissible) return;
    onClose();
  };

  const accessibleBackdrop = dismissible && !title;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleRequestClose}
      onDismiss={onDismiss}
      testID={testID}
    >
      <Pressable
        style={styles.backdrop}
        onPress={handleRequestClose}
        accessible={accessibleBackdrop}
        importantForAccessibility={accessibleBackdrop ? "yes" : "no"}
        accessibilityRole={accessibleBackdrop ? "button" : undefined}
        accessibilityLabel={accessibleBackdrop ? "Cerrar" : undefined}
        disabled={!dismissible}
      />
      <KeyboardViewport enabled={visible && keyboardAware} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              paddingBottom: insets.bottom + spacing[16],
              transform: [
                {
                  translateY: translateY.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 400],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.header}>
              <View ref={titleRef} accessible accessibilityRole="header" style={styles.headerTitle}>
                <Typography.TitleMedium>{title}</Typography.TitleMedium>
              </View>
              {dismissible ? <IconButton name="close" onPress={handleRequestClose} accessibilityLabel="Cerrar" /> : null}
            </View>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardViewport>
      {visible ? overlay : null}
    </Modal>
  );
};

export default BottomSheet;

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: darkTheme.colors.overlay,
  },
  panel: {
    marginTop: "auto",
    backgroundColor: color.surface,
    borderTopWidth: 1,
    borderColor: color.borderSubtle,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    maxHeight: "80%",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: color.borderControl,
    marginTop: spacing[8],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[20],
    paddingTop: spacing[8],
  },
  headerTitle: {
    flexShrink: 1,
  },
});
