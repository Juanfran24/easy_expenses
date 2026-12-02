// Mock de @expo/vector-icons para el proyecto "components" de Jest.
//
// expo-font resuelve su módulo nativo con requireNativeModule('ExpoFontLoader')
// (API nueva de expo-modules-core). El mock de módulos nativos que trae
// jest-expo ~52 solo cubre el puente legado (NativeUnimoduleProxy), así que
// ExpoFontLoader.getLoadedFonts() no devuelve un array en este entorno y
// cualquier ícono de @expo/vector-icons revienta con
// "loadedNativeFonts.forEach is not a function" antes de renderizar nada
// (reproducible incluso fuera de esta sesión, con <MaterialIcons /> solo).
//
// En vez de parchear expo-font, se sustituye el paquete completo por un
// Text con el nombre del glifo — suficiente para que las pruebas de
// estructura/props no dependan de resolver esa incompatibilidad primero.
// Ver jest.config.js para el moduleNameMapper y U-00.2 (auditoría de deuda
// visual en código) para decidir si esto se resuelve de raíz más adelante.

import React from "react";
import { Text, TextProps } from "react-native";

interface IconMockProps extends TextProps {
  name?: string;
  size?: number;
  color?: string;
}

const IconMock = ({ name, ...rest }: IconMockProps) => (
  <Text accessibilityLabel={name ? `icon-${name}` : "icon"} {...rest}>
    {name ? `[icon:${name}]` : "[icon]"}
  </Text>
);

export const MaterialIcons = IconMock;
export const MaterialCommunityIcons = IconMock;
export const FontAwesome5 = IconMock;
export const Feather = IconMock;
export default IconMock;
