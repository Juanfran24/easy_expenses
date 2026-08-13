import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import Configuration from "../screens/Configuration";
import BottomTabStack, { BottomTabParamList } from "./bottomTab";
import colors from "../constants/colors";
import { FlexBetween } from "../components/FlexBox/FlexBetween";
import IconApp from "../../assets/images/icon_app.svg";
import EasyExpenses from "../../assets/images/easy_expenses.svg";
import AppBarMenu from "../components/AppBarMenu";
import Typography from "../components/Typography";
import CreateCategory from "../screens/Configuration/CreateCategory";
import CategoryManagement from "../screens/Configuration/CategoryManagement";
import Accounts from "../screens/Configuration/Accounts";
import CreateAccount from "../screens/Configuration/Accounts/CreateAccount";
import { NavigatorScreenParams } from "@react-navigation/native";
import BackButtonHeader from "../components/BackButtonHeader";
import CreateAndEditTransactions from "../screens/Transactions/CreateAndEdit";
import { SerializedTransaction } from "../models/Transaction";
import { AccountType } from "../models/Account";

// Definimos los tipos de las rutas
export type RootStackParamList = {
  Home: NavigatorScreenParams<BottomTabParamList>;
  Configuration: undefined;
  CategoryManagement: undefined;
  CreateCategory: {
    category?: {
      id: string;
      name: string;
      type: "Ingreso" | "Gasto";
      icon: string;
      color: string;
    };
  } | undefined;
  Accounts: undefined;
  CreateAccount: {
    account?: {
      id: string;
      name: string;
      type: AccountType;
      color?: string;
      openingBalanceMinor: number;
      includeInTotal: boolean;
      sortOrder: number;
    };
  } | undefined;
  CreateAndEditTransactions: {
    type: "ingreso" | "gasto";
    id?: string;
    isEditing?: boolean;
    transaction?: SerializedTransaction;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const RootStack = () => {
  return (
    <Stack.Navigator initialRouteName="Home">
      <Stack.Screen
        name="Home"
        component={BottomTabStack}
        options={{
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerRight: () => <AppBarMenu />,
          headerLeft: () => (
            <FlexBetween style={{ gap: 11, marginLeft: 10 }}>
              <IconApp />
              <EasyExpenses />
            </FlexBetween>
          ),
          headerTitle: "",
        }}
      />
      <Stack.Screen
        name="Configuration"
        component={Configuration}
        options={{
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>Configuración</Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        }}
      />
      <Stack.Screen
        name="CategoryManagement"
        component={CategoryManagement}
        options={{
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>Categorías</Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        }}
      />
      <Stack.Screen
        name="CreateCategory"
        component={CreateCategory}
        options={({ route }) => ({
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>
              {route.params?.category ? "Editar categoría" : "Crear categoría"}
            </Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        })}
      />
      <Stack.Screen
        name="Accounts"
        component={Accounts}
        options={{
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>Cuentas</Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        }}
      />
      <Stack.Screen
        name="CreateAccount"
        component={CreateAccount}
        options={({ route }) => ({
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>
              {route.params?.account ? "Editar cuenta" : "Crear cuenta"}
            </Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        })}
      />
      <Stack.Screen
        name="CreateAndEditTransactions"
        component={CreateAndEditTransactions}
        options={({ route }) => {
          const { type } = route.params;

          return {
            headerStyle: {
              backgroundColor: colors.backgrounds.light,
            },
            headerShadowVisible: false,
            headerTitle: () => (
              <Typography.H5.Regular>{`Agregar ${type}`}</Typography.H5.Regular>
            ),
            headerLeft: () => <BackButtonHeader />,
            headerTitleAlign: "center",
            headerTintColor: colors.textsAndIcons.main,
          };
        }}
      />
    </Stack.Navigator>
  );
};

export default RootStack;
