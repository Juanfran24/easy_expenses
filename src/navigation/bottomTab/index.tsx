import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import HomeGate from "@/src/screens/Home/HomeGate";
import PaymentsGate from "@/src/screens/Payments/PaymentsGate";
import ReportsGate from "@/src/screens/Reports/ReportsGate";
import TransactionsGate from "@/src/screens/Transactions/TransactionsGate";
import colors from "@/src/constants/colors";

export type BottomTabParamList = {
  Inicio: undefined;
  Movimientos: undefined;
  Plan: { section: "budgets"; budgetPreview?: { spaceId: string; periodKey: string } } | undefined;
  Reportes: undefined;
};

const Tab = createBottomTabNavigator<BottomTabParamList>();

const BottomTabStack = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: colors.backgrounds.medium,
          borderTopWidth: 0,
          borderTopLeftRadius: 10,
          borderTopRightRadius: 10,
          height: 64,
          // El SafeAreaView raíz (src/app/index.tsx) ya reserva el inset inferior
          // para toda la app; react-navigation suma su propio paddingBottom:
          // insets.bottom aquí (BottomTabBar.js) pensado para navegadores sin ese
          // SafeAreaView. Sin anularlo, el inset se cuenta dos veces: una vez
          // recorta el label dentro de los 64 fijos, sumarlo a la altura (como se
          // probó primero) deja un hueco muerto igual de grande debajo (S-01.4).
          paddingBottom: 0,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "400",
        },
        tabBarActiveTintColor: colors.primary.main,
        tabBarInactiveTintColor: colors.borders.medium,
      }}
      backBehavior="firstRoute"
    >
      <Tab.Screen
        name="Inicio"
        component={HomeGate}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="home-filled" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Movimientos"
        component={TransactionsGate}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="sync-alt" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Plan"
        component={PaymentsGate}
        options={{
          // U-05.1 (anexo §4.1): tab renombrado de "Pagos"/"Obligaciones" a
          // "Plan", ruta técnica `planning`. Hoy solo contiene Obligaciones
          // (PaymentsGate); los segmentos Presupuestos/Metas del anexo §4.1
          // se añaden cuando PR-08/PR-10 existan (U-06.1 los dejó pendientes
          // de esta reestructura, ver su ficha). La route key interna ya
          // puede renombrarse de "Pagos" a "Plan" sin riesgo: no hay tests
          // que la referencien por string y las dos autonavegaciones a
          // "Pagos" (v1 Payments/index.tsx) se actualizan junto con esto.
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="payments" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Reportes"
        component={ReportsGate}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="bar-chart" color={color} size={24} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export default BottomTabStack;
