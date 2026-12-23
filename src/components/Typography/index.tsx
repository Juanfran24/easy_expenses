import React from "react";
import { Text, TextProps, StyleSheet, StyleProp, TextStyle } from "react-native";
import { styles } from "./styles";
import { typography } from "@/src/shared/theme/typography";
import { color } from "@/src/shared/theme/colors";
import { describeMaskedMoney, hasMaskedMoney } from "@/src/domain/money";

interface TypographyProps extends TextProps {
  children: React.ReactNode;
  styles?: StyleProp<TextStyle>;
}

// Hidden amounts are dots, which a screen reader would spell out.
const readable = (props: TypographyProps): TypographyProps => {
  const parts = React.Children.toArray(props.children);
  if (!parts.every((part) => typeof part === "string" || typeof part === "number")) return props;
  const text = parts.join("");
  return hasMaskedMoney(text) ? { accessibilityLabel: describeMaskedMoney(text), ...props } : props;
};

const semanticColor = StyleSheet.create({
  default: { color: color.textPrimary },
});

const Typography = {
  // API semántica del anexo §5.2 — usar en código nuevo (U-04.2 en adelante).
  // Compone por arrays de estilos, nunca por spread (anexo §5.2, regla de
  // implementación).
  Figure: (props: TypographyProps) => <Text style={[typography.figure, semanticColor.default, props.styles]} {...readable(props)} />,
  Display: (props: TypographyProps) => <Text style={[typography.display, semanticColor.default, props.styles]} {...readable(props)} />,
  TitleLarge: (props: TypographyProps) => <Text style={[typography.titleLarge, semanticColor.default, props.styles]} {...readable(props)} />,
  TitleMedium: (props: TypographyProps) => <Text style={[typography.titleMedium, semanticColor.default, props.styles]} {...readable(props)} />,
  TitleSmall: (props: TypographyProps) => <Text style={[typography.titleSmall, semanticColor.default, props.styles]} {...readable(props)} />,
  BodyLarge: (props: TypographyProps) => <Text style={[typography.bodyLarge, semanticColor.default, props.styles]} {...readable(props)} />,
  BodyMedium: (props: TypographyProps) => <Text style={[typography.bodyMedium, semanticColor.default, props.styles]} {...readable(props)} />,
  LabelLarge: (props: TypographyProps) => <Text style={[typography.labelLarge, semanticColor.default, props.styles]} {...readable(props)} />,
  LabelMedium: (props: TypographyProps) => <Text style={[typography.labelMedium, semanticColor.default, props.styles]} {...readable(props)} />,
  Caption: (props: TypographyProps) => <Text style={[typography.caption, semanticColor.default, props.styles]} {...readable(props)} />,
  Micro: (props: TypographyProps) => <Text style={[typography.micro, semanticColor.default, props.styles]} {...readable(props)} />,

  // API legado (H1..P4): no usar en código nuevo.
  H1: (props: TypographyProps) => <Text style={[styles.h1, props.styles]} {...readable(props)} />,
  H2: (props: TypographyProps) => <Text style={[styles.h2, props.styles]} {...readable(props)} />,
  H3: (props: TypographyProps) => <Text style={[styles.h3, props.styles]} {...readable(props)} />,
  H4: (props: TypographyProps) => <Text style={[styles.h4, props.styles]} {...readable(props)} />,
  H5: {
    Bold: (props: TypographyProps) => <Text style={[styles.h5Bold, props.styles]} {...readable(props)} />,
    SemiBold: (props: TypographyProps) => <Text style={[styles.h5SemiBold, props.styles]} {...readable(props)} />,
    Regular: (props: TypographyProps) => <Text style={[styles.h5Regular, props.styles]} {...readable(props)} />,
  },
  H6: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.h6SemiBold, props.styles]} {...readable(props)} />,
    Regular: (props: TypographyProps) => <Text style={[styles.h6Regular, props.styles]} {...readable(props)} />,
    Light: (props: TypographyProps) => <Text style={[styles.h6Light, props.styles]} {...readable(props)} />,
  },
  P1: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p1SemiBold, props.styles]} {...readable(props)} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p1Regular, props.styles]} {...readable(props)} />,
  },
  P2: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p2SemiBold, props.styles]} {...readable(props)} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p2Regular, props.styles]} {...readable(props)} />,
  },
  P3: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p3SemiBold, props.styles]} {...readable(props)} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p3Regular, props.styles]} {...readable(props)} />,
    Underline: (props: TypographyProps) => <Text style={[styles.p3UnderlineRegular, props.styles]} {...readable(props)} />,
    Light: (props: TypographyProps) => <Text style={[styles.p3Light, props.styles]} {...readable(props)} />,
  },
  P4: {
    Regular: (props: TypographyProps) => <Text style={[styles.p4Regular, props.styles]} {...readable(props)} />,
  }
}

export default Typography;
