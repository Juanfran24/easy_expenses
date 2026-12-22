import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import Configuration from "../screens/Configuration";
import { Spaces, HouseholdDetail } from "../screens/Configuration/Spaces";
import BankAlertDetection from "../screens/Configuration/BankAlertDetection";
import CreateHousehold from "../screens/Configuration/CreateHousehold";
import BottomTabStack, { BottomTabParamList } from "./bottomTab";
import CreateCategory from "../screens/Configuration/CreateCategory";
import CategoryManagement from "../screens/Configuration/CategoryManagement";
import Accounts from "../screens/Configuration/Accounts";
import CreateAccount from "../screens/Configuration/Accounts/CreateAccount";
import AccountDetail from "../screens/Configuration/Accounts/AccountDetail";
import AccountTransfer from "../screens/Configuration/Accounts/Transfer";
import { NavigatorScreenParams } from "@react-navigation/native";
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
import { AccountType } from "../models/Account";
import type { SpaceCategoryType } from "../models/SpaceCategory";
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
  Spaces: undefined;
  HouseholdDetail: { spaceId: string };
  // `openDisclosure`: opens the notifications disclosure on arrival, once.
  BankAlertDetection: { openDisclosure?: boolean } | undefined;
  CreateHousehold: undefined;
  CategoryManagement: undefined;
  CreateCategory: {
    spaceId: string;
    type: SpaceCategoryType;
    categoryId?: string;
    lockType?: boolean;
  };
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
  CreateTransactionV2: {
    type?: TransactionType;
    isEditing?: boolean;
    transaction?: SerializedFinanceTransaction;
  } | undefined;
  TransactionsListV2: {
    categoryId?: string;
    period?: TransactionPeriodPreset;
    budgetMonth?: { periodKey: string; timezone: string };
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
  CreateBudget: { budget?: SerializedBudget; initialMonth?: { spaceId: string; periodKey: string } } | undefined;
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
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Configuration"
        component={Configuration}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CategoryManagement"
        component={CategoryManagement}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CreateCategory"
        component={CreateCategory}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="Accounts" component={Accounts} options={{ headerShown: false }} />
      <Stack.Screen name="Spaces" component={Spaces} options={{ headerShown: false }} />
      <Stack.Screen name="HouseholdDetail" component={HouseholdDetail} options={{ headerShown: false }} />
      <Stack.Screen name="BankAlertDetection" component={BankAlertDetection} options={{ headerShown: false }} />
      <Stack.Screen name="CreateHousehold" component={CreateHousehold} options={{ headerShown: false }} />
      <Stack.Screen name="CreateAccount" component={CreateAccount} options={{ headerShown: false }} />
      <Stack.Screen name="AccountDetail" component={AccountDetail} options={{ headerShown: false }} />
      <Stack.Screen name="AccountTransfer" component={AccountTransfer} options={{ headerShown: false }} />
      <Stack.Screen
        name="CreateTransactionV2"
        component={CreateTransactionV2}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TransactionsListV2"
        component={TransactionsListV2}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TransactionDetailV2"
        component={TransactionDetailV2}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CreateBillV2"
        component={CreateBillV2}
        options={{ headerShown: false }}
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
