import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import Home from "@/src/screens/Home";
import Payments from "@/src/screens/Payments";
import Reports from "@/src/screens/Reports";
import TransactionsGate from "@/src/screens/Transactions/TransactionsGate";
import colors from "@/src/constants/colors";

export type BottomTabParamList = {
  Inicio: undefined;
  Transacciones: undefined;
  Pagos: undefined;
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
        component={Home}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="home-filled" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Transacciones"
        component={TransactionsGate}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="sync-alt" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Pagos"
        component={Payments}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="payments" color={color} size={24} />
          ),
        }}
      />
      <Tab.Screen
        name="Reportes"
        component={Reports}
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
