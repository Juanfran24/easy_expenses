import React from "react";
import { useWindowDimensions } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import { screenErrorLayout } from "@/src/components/ErrorBoundary";
import HomeV2 from "@/src/screens/Home/HomeV2";
import PlanWorkspace from "@/src/screens/Payments/PaymentsGate";
import ReportsV2 from "@/src/screens/Reports/ReportsV2";
import TransactionsListV2 from "@/src/screens/Transactions/TransactionsListV2";
import { typography } from "@/src/shared/theme/typography";
import { darkTheme } from "@/src/shared/theme/semantic";

export type BottomTabParamList = {
  Inicio: undefined;
  // Personal space whose «Por revisar» tray should open (bank-alert notice tapped).
  Movimientos: { bankAlertTray?: string } | undefined;
  Plan: { section?: "bills" | "budgets" | "goals"; budgetPreview?: { spaceId: string; periodKey: string } } | undefined;
  Reportes: undefined;
};

const Tab = createBottomTabNavigator<BottomTabParamList>();

const BottomTabStack = () => {
  // Equal widths keep the bar centred. Only large text needs more room for the two long labels.
  const longLabel = { flex: useWindowDimensions().fontScale > 1.3 ? 1.5 : 1 };
  return (
    <Tab.Navigator
      screenLayout={screenErrorLayout}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: darkTheme.colors.surfaceCard,
          borderTopWidth: 0,
          borderTopLeftRadius: 12,
          borderTopRightRadius: 12,
          height: 64,
          // El SafeAreaView raíz (src/app/index.tsx) ya reserva el inset inferior
          // para toda la app; react-navigation suma su propio paddingBottom:
          // insets.bottom aquí (BottomTabBar.js) pensado para navegadores sin ese
          // SafeAreaView. Sin anularlo, el inset se cuenta dos veces: una vez
          // recorta el label dentro de los 64 fijos, sumarlo a la altura (como se
          // probó primero) deja un hueco muerto igual de grande debajo (S-01.4).
          paddingBottom: 0,
        },
        tabBarLabelStyle: typography.micro,
        tabBarActiveTintColor: darkTheme.colors.brandPrimary,
        tabBarInactiveTintColor: darkTheme.colors.textSecondary,
      }}
      backBehavior="firstRoute"
    >
      <Tab.Screen
        name="Inicio"
        component={HomeV2}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="home-filled" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Movimientos"
        component={TransactionsListV2}
        options={{
          tabBarLabel: "Historial",
          tabBarAccessibilityLabel: "Historial",
          tabBarItemStyle: longLabel,
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="sync-alt" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Plan"
        component={PlanWorkspace}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="payments" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Reportes"
        component={ReportsV2}
        options={{
          tabBarItemStyle: longLabel,
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="bar-chart" color={color} size={24} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export default BottomTabStack;
