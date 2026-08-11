import React, { useEffect } from "react";
import {
  Sora_300Light,
  Sora_400Regular,
  Sora_600SemiBold,
  Sora_700Bold,
  Sora_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/sora";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import colors from "../constants/colors";
import { AppProvider } from "../context";
import RootLayout from "../layout";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useAuth } from "../context/AuthContext/useAuth";

export default function App() {
  const { isLoading: isLoadingSignIn } = useAuth();
  const [loaded, error] = useFonts({
    Sora_ExtraBold: Sora_800ExtraBold,
    Sora_Bold: Sora_700Bold,
    Sora_SemiBold: Sora_600SemiBold,
    Sora_Regular: Sora_400Regular,
    Sora_Light: Sora_300Light,
  });

  useEffect(() => {
    async function prepare() {
      await SplashScreen.preventAutoHideAsync();
      // Ocultar el splash solo cuando las fuentes estén listas (o haya error) y no esté cargando el signin
      if ((loaded || error) && !isLoadingSignIn) {
        await SplashScreen.hideAsync();
      }
    }
    prepare();
  }, [loaded, error, isLoadingSignIn]);

  // Mientras las fuentes no estén listas o esté cargando el signin, mantener splash
  if (!loaded || isLoadingSignIn) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: colors.backgrounds.base }}
    >
      <SafeAreaProvider>
        {/* edges sin "top" (S-01.4): todo screen con sesión pasa por un header
            nativo de native-stack, que ya reserva su propio inset superior y
            no se puede desactivar bajo edge-to-edge obligatorio (SDK 35+ hace
            que `headerTopInsetEnabled`/`topInsetEnabled` no tengan efecto,
            ver react-native-screens). Reservarlo también aquí lo duplicaba.
            AuthStack (sin header, `headerShown:false`) reserva su propio "top"
            en `src/navigation/auth/index.tsx`. */}
        <SafeAreaView style={{ flex: 1 }} edges={["bottom", "left", "right"]}>
          <AppProvider>
            {/* Edge-to-edge es obligatorio desde Android 15 / RN 0.81 (S-01.3):
                `backgroundColor` de StatusBar queda sin efecto (la barra es
                transparente por diseño) — solo controla el color de íconos.
                El color de fondo real lo aporta el contenedor raíz de arriba. */}
            <StatusBar barStyle="light-content" />
            {/* expo-router proveía este NavigationContainer de forma
                implícita (aunque no participaba en el enrutamiento — ver
                ADR-0001). Al retirarlo en S-01.5, hace falta declararlo
                explícitamente: sin él, `@react-navigation/bottom-tabs` y
                `@react-navigation/native-stack` no pueden registrar sus
                navegadores ("Couldn't register the navigator"). */}
            <NavigationContainer>
              <RootLayout />
            </NavigationContainer>
          </AppProvider>
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
