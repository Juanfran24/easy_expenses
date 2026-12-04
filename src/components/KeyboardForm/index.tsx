import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View,
  type ScrollViewProps, type StyleProp, type ViewStyle,
} from "react-native";
import { keyboardOverlap, revealOffset } from "./geometry";

function useKeyboardTop(enabled = true) {
  const [top, setTop] = useState<number>();

  useEffect(() => {
    if (!enabled) return;
    setTop(Keyboard.metrics()?.screenY);
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillChangeFrame" : "keyboardDidShow",
      ({ endCoordinates }) => setTop(endCoordinates.screenY));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setTop(undefined));
    return () => { show.remove(); hide.remove(); };
  }, [enabled]);

  return enabled ? top : undefined;
}

export function KeyboardViewport({ children, style, enabled, pointerEvents }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  enabled: boolean;
  pointerEvents?: ViewStyle["pointerEvents"];
}) {
  const android = enabled && Platform.OS === "android";
  const top = useKeyboardTop(android);
  const viewport = useRef<View>(null);
  const [overlap, setOverlap] = useState(0);
  const measureVersion = useRef({ value: 0 }).current;
  const measure = useCallback(() => {
    const version = ++measureVersion.value;
    if (top === undefined) return;
    viewport.current?.measureInWindow((_x, y, _width, height) => {
      if (version === measureVersion.value && height > 0) setOverlap(keyboardOverlap(y, height, top));
    });
  }, [measureVersion, top]);

  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => {
      cancelAnimationFrame(frame);
      measureVersion.value++;
    };
  }, [measure, measureVersion]);

  if (Platform.OS === "ios") {
    return <KeyboardAvoidingView enabled={enabled} pointerEvents={pointerEvents} behavior="padding" style={[styles.fill, style]}>
      {children}
    </KeyboardAvoidingView>;
  }

  return <View ref={viewport} pointerEvents={pointerEvents} collapsable={!android} onLayout={android ? measure : undefined}
    style={[styles.fill, style, top !== undefined && overlap > 0 && { paddingBottom: overlap }]}>
    {children}
  </View>;
}

type FocusedField = { input: TextInput; bounds?: View | null };
const FocusFieldContext = createContext<((field: FocusedField) => void) | undefined>(undefined);

export function useKeyboardField() {
  const reveal = useContext(FocusFieldContext);
  const inputRef = useRef<TextInput>(null);
  const fieldRef = useRef<View>(null);
  return {
    inputRef,
    fieldRef,
    onFocus: () => {
      if (inputRef.current) reveal?.({ input: inputRef.current, bounds: fieldRef.current });
    },
  };
}

export function KeyboardFormScroll({
  ref, children, onLayout, onScroll, onContentSizeChange, ...props
}: ScrollViewProps & { ref?: React.Ref<ScrollView> }) {
  const scroll = useRef<ScrollView>(null);
  const field = useRef<FocusedField | undefined>(undefined);
  const offset = useRef(0);
  const contentHeight = useRef(0);
  const top = useKeyboardTop();
  const frame = useRef<number | undefined>(undefined);
  const revealVersion = useRef({ value: 0 }).current;
  const attach = useCallback((node: ScrollView | null) => {
    scroll.current = node;
    if (typeof ref === "function") return ref(node);
    if (ref) ref.current = node;
  }, [ref]);

  const reveal = useCallback(() => {
    const version = ++revealVersion.value;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    if (top === undefined) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const focused = field.current;
      const target = scroll.current;
      const isCurrent = () => version === revealVersion.value && focused === field.current && target === scroll.current
        && focused?.input === TextInput.State.currentlyFocusedInput();
      if (!focused || !target || !isCurrent()) return;
      target.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
        if (!isCurrent() || height <= 0) return;
        const show = (bounds: View | TextInput) => bounds.measureInWindow((_left, fieldTop, _w, fieldHeight) => {
          if (!isCurrent() || fieldHeight <= 0) return;
          const bottom = Math.min(y + height, top);
          if (bounds !== focused.input && fieldHeight > bottom - y) {
            show(focused.input);
            return;
          }
          const next = revealOffset(
            { top: fieldTop, bottom: fieldTop + fieldHeight },
            { top: y, bottom },
            offset.current,
            Math.max(0, contentHeight.current - height),
          );
          if (next !== offset.current) {
            offset.current = next;
            target.scrollTo({ y: next, animated: false });
          }
        });
        show(focused.bounds ?? focused.input);
      });
    });
  }, [revealVersion, top]);

  const focusField = useCallback((focused: FocusedField) => {
    field.current = focused;
    reveal();
  }, [reveal]);

  useEffect(() => {
    reveal();
    return () => {
      revealVersion.value++;
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [reveal, revealVersion]);

  return (
    <FocusFieldContext.Provider value={focusField}>
      <ScrollView {...props} ref={attach} keyboardShouldPersistTaps="handled"
        onLayout={(event) => { onLayout?.(event); reveal(); }}
        onContentSizeChange={(width, height) => {
          contentHeight.current = height;
          onContentSizeChange?.(width, height);
          reveal();
        }}
        onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; onScroll?.(event); }}
        scrollEventThrottle={props.scrollEventThrottle ?? 16}>
        {children}
      </ScrollView>
    </FocusFieldContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
