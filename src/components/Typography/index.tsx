import React from "react";
import { Text, TextProps, StyleSheet, StyleProp, TextStyle } from "react-native";
import { styles } from "./styles";
import { typography } from "@/src/shared/theme/typography";
import { color } from "@/src/shared/theme/colors";

interface TypographyProps extends TextProps {
  children: React.ReactNode;
  styles?: StyleProp<TextStyle>;
}

const semanticColor = StyleSheet.create({
  default: { color: color.textPrimary },
});

const Typography = {
  // API semántica del anexo §5.2 — usar en código nuevo (U-04.2 en adelante).
  // Compone por arrays de estilos, nunca por spread (anexo §5.2, regla de
  // implementación).
  Display: (props: TypographyProps) => <Text style={[typography.display, semanticColor.default, props.styles]} {...props} />,
  TitleLarge: (props: TypographyProps) => <Text style={[typography.titleLarge, semanticColor.default, props.styles]} {...props} />,
  TitleMedium: (props: TypographyProps) => <Text style={[typography.titleMedium, semanticColor.default, props.styles]} {...props} />,
  TitleSmall: (props: TypographyProps) => <Text style={[typography.titleSmall, semanticColor.default, props.styles]} {...props} />,
  BodyLarge: (props: TypographyProps) => <Text style={[typography.bodyLarge, semanticColor.default, props.styles]} {...props} />,
  BodyMedium: (props: TypographyProps) => <Text style={[typography.bodyMedium, semanticColor.default, props.styles]} {...props} />,
  LabelLarge: (props: TypographyProps) => <Text style={[typography.labelLarge, semanticColor.default, props.styles]} {...props} />,
  LabelMedium: (props: TypographyProps) => <Text style={[typography.labelMedium, semanticColor.default, props.styles]} {...props} />,
  Caption: (props: TypographyProps) => <Text style={[typography.caption, semanticColor.default, props.styles]} {...props} />,

  // API legado (H1..P4): en uso en 46 archivos hoy. Se mantiene funcionando
  // sin cambio visual — migrar cada pantalla a la API semántica de arriba es
  // trabajo de la sesión U- que toque esa pantalla, no de U-04.1 (ver
  // docs/SESIONES_UI_EASY_EXPENSES_DEV.md, U-04.1, "Riesgos y pendientes").
  H1: (props: TypographyProps) => <Text style={[styles.h1, props.styles]} {...props} />,
  H2: (props: TypographyProps) => <Text style={[styles.h2, props.styles]} {...props} />,
  H3: (props: TypographyProps) => <Text style={[styles.h3, props.styles]} {...props} />,
  H4: (props: TypographyProps) => <Text style={[styles.h4, props.styles]} {...props} />,
  H5: {
    Bold: (props: TypographyProps) => <Text style={[styles.h5Bold, props.styles]} {...props} />,
    SemiBold: (props: TypographyProps) => <Text style={[styles.h5SemiBold, props.styles]} {...props} />,
    Regular: (props: TypographyProps) => <Text style={[styles.h5Regular, props.styles]} {...props} />,
  },
  H6: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.h6SemiBold, props.styles]} {...props} />,
    Regular: (props: TypographyProps) => <Text style={[styles.h6Regular, props.styles]} {...props} />,
    Light: (props: TypographyProps) => <Text style={[styles.h6Light, props.styles]} {...props} />,
  },
  P1: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p1SemiBold, props.styles]} {...props} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p1Regular, props.styles]} {...props} />,
  },
  P2: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p2SemiBold, props.styles]} {...props} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p2Regular, props.styles]} {...props} />,
  },
  P3: {
    SemiBold: (props: TypographyProps) => <Text style={[styles.p3SemiBold, props.styles]} {...props} />,
    Regular: (props: TypographyProps) => <Text style={[styles.p3Regular, props.styles]} {...props} />,
    Underline: (props: TypographyProps) => <Text style={[styles.p3UnderlineRegular, props.styles]} {...props} />,
    Light: (props: TypographyProps) => <Text style={[styles.p3Light, props.styles]} {...props} />,
  },
  P4: {
    Regular: (props: TypographyProps) => <Text style={[styles.p4Regular, props.styles]} {...props} />,
  }
}

export default Typography;
