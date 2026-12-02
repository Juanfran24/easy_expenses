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
import AccountDetail from "../screens/Configuration/Accounts/AccountDetail";
import AccountTransfer from "../screens/Configuration/Accounts/Transfer";
import { NavigatorScreenParams } from "@react-navigation/native";
import BackButtonHeader from "../components/BackButtonHeader";
import CreateAndEditTransactions from "../screens/Transactions/CreateAndEdit";
import CreateTransactionV2 from "../screens/Transactions/CreateTransactionV2";
import TransactionsListV2 from "../screens/Transactions/TransactionsListV2";
import TransactionDetailV2 from "../screens/Transactions/TransactionDetailV2";
import CreateBillV2 from "../screens/Payments/CreateBillV2";
import CreateBudget from "../screens/Payments/CreateBudget";
import CreateGoal from "../screens/Payments/CreateGoal";
import GoalContributions from "../screens/Payments/GoalContributions";
import { SerializedBill } from "../models/Bill";
import { SerializedBudget } from "../models/Budget";
import { SerializedSavingsGoal } from "../models/SavingsGoal";
import { SerializedBillOccurrence } from "../models/BillOccurrence";
import { SerializedTransaction } from "../models/Transaction";
import { AccountType } from "../models/Account";
import { SerializedFinanceTransaction, TransactionType } from "../models/FinanceTransaction";
import { TransactionPeriodPreset } from "../features/transactions/transactionPeriods";
import {
  CostNatureFilter,
  TransactionStatusFilter,
  TransactionTypeFilter,
} from "../features/transactions/transactionListFilters";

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
  // U-04.5: primer módulo completo sobre ScreenScaffold/AppTopBar — estas
  // cuatro rutas (Accounts/CreateAccount arriba + las dos de abajo) llevan
  // `headerShown: false` porque cada pantalla arma su propio AppTopBar, en
  // vez del header nativo con `Typography.H5.Regular`/`BackButtonHeader`
  // que usan el resto de pantallas del stack.
  AccountDetail: { accountId: string };
  AccountTransfer: { sourceAccountId?: string } | undefined;
  CreateAndEditTransactions: {
    type: "ingreso" | "gasto";
    id?: string;
    isEditing?: boolean;
    transaction?: SerializedTransaction;
  };
  // S-05.5: pantalla v2, registrada para poder probarla y navegar a ella
  // directamente, pero deliberadamente sin enlazar todavía desde el FAB ni
  // la lista de Transacciones — esos siguen creando/editando v1 hasta el
  // cutover con feature flag de S-05.8 (spaces/{spaceId}/transactions y
  // spaces/{spaceId}/categories todavía no tienen reglas de Firestore
  // propias, así que conectar el flujo principal ahora fallaría con
  // permission-denied contra un backend real).
  CreateTransactionV2: {
    type?: TransactionType;
    isEditing?: boolean;
    transaction?: SerializedFinanceTransaction;
  } | undefined;
  // S-05.6: mismo criterio que CreateTransactionV2 arriba — pantalla v2
  // registrada para probarla y navegar directo, pero sin enlazar desde la
  // pestaña de Transacciones (esa sigue mostrando v1) hasta el cutover de
  // S-05.8. `spaces/{spaceId}/transactions` todavía no tiene reglas propias.
  TransactionsListV2: {
    categoryId?: string;
    period?: TransactionPeriodPreset;
    reportMonth?: { periodKey: string; timezone: string };
    type?: TransactionTypeFilter;
    status?: TransactionStatusFilter;
    costNature?: CostNatureFilter;
  } | undefined;
  // S-05.7: detalle de transacción v2, mismo criterio ADR-0010. Tocar una
  // fila de TransactionsListV2 navega aquí (no directo a editar, anexo §8.4:
  // "abrir el menú de una fila no activa el detalle de la fila" implica que
  // tocar la fila SÍ abre el detalle); editar/duplicar desde aquí navegan a
  // CreateTransactionV2.
  TransactionDetailV2: {
    transaction: SerializedFinanceTransaction;
  };
  // S-06.4: crear (sin params) o editar. Recibe el Bill/BillOccurrence
  // COMPLETOS serializados (mismo patrón que CreateTransactionV2/
  // TransactionDetailV2, S-05.7) — buscarlos por id contra
  // useBills()/useBillOccurrences() no sirve: esas queries siguen en vuelo
  // en el primer render y los `useState` iniciales del formulario solo leen
  // su valor una vez, en el montaje.
  CreateBillV2: { bill: SerializedBill; occurrence: SerializedBillOccurrence } | undefined;
  // S-08.3: crear (sin params) o editar. Recibe el Budget COMPLETO
  // serializado (mismo patrón que CreateBillV2/CreateTransactionV2), no
  // buscarlo por id contra useBudgets() porque esa query puede seguir en
  // vuelo en el primer render.
  CreateBudget: { budget?: SerializedBudget } | undefined;
  CreateGoal: { goal?: SerializedSavingsGoal } | undefined;
  GoalContributions: { goalId: string };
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
      <Stack.Screen name="Accounts" component={Accounts} options={{ headerShown: false }} />
      <Stack.Screen name="CreateAccount" component={CreateAccount} options={{ headerShown: false }} />
      <Stack.Screen name="AccountDetail" component={AccountDetail} options={{ headerShown: false }} />
      <Stack.Screen name="AccountTransfer" component={AccountTransfer} options={{ headerShown: false }} />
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
      <Stack.Screen
        name="CreateTransactionV2"
        component={CreateTransactionV2}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TransactionsListV2"
        component={TransactionsListV2}
        options={{
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => <Typography.H5.Regular>Movimientos</Typography.H5.Regular>,
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        }}
      />
      <Stack.Screen
        name="TransactionDetailV2"
        component={TransactionDetailV2}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CreateBillV2"
        component={CreateBillV2}
        options={({ route }) => ({
          headerStyle: {
            backgroundColor: colors.backgrounds.light,
          },
          headerShadowVisible: false,
          headerTitle: () => (
            <Typography.H5.Regular>
              {route.params ? "Editar obligación" : "Nueva obligación"}
            </Typography.H5.Regular>
          ),
          headerLeft: () => <BackButtonHeader />,
          headerTitleAlign: "center",
          headerTintColor: colors.textsAndIcons.main,
        })}
      />
      <Stack.Screen
        name="CreateBudget"
        component={CreateBudget}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="CreateGoal" component={CreateGoal} options={{ headerShown: false }} />
      <Stack.Screen name="GoalContributions" component={GoalContributions} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
};

export default RootStack;
