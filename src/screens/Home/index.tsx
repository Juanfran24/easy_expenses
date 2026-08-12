import { AppButton } from "@/src/components/AppButton";
import DonutChartHome, {
  PieChartDatum,
} from "@/src/components/DonutChartHome";
import SpeedFabView from "@/src/components/FABButtom";
import { FlexBox } from "@/src/components/FlexBox";
import TransactionCard from "@/src/components/TransactionCard";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { getCategoryTransaction, Navigation } from "@/src/utils";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Transaction } from "@/src/models/Transaction";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { User } from "firebase/auth";
import { transformToCurrency } from "@/src/utils";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useStore } from "@/src/store";
import { useCategories } from "@/src/features/categories";

const Home = () => {
  const { user } = useAuth();
  const { displayName } = user as User;
  const navigation = Navigation();
  const [loading, setLoading] = useState<boolean>(true);
  const [netFlow, setNetFlow] = useState<number>(0);
  const [pieData, setPieData] = useState<PieChartDatum[]>([]);
  const [savingsRate, setSavingsRate] = useState<number | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>(
    []
  );
  const [refreshing, setRefreshing] = useState(false);

  const { data: categories = [] } = useCategories();

  // S-02.5 (plan §6.1, filas 1-3): antes ninguna de estas cifras filtraba
  // por periodo, así que "saldo disponible" y el gráfico mezclaban meses
  // anteriores con el actual, y el donut mostraba income/(income+expense) —
  // un porcentaje sin interpretación financiera, no una tasa de ahorro.
  const calculateBalanceAndChartData = useCallback(
    (transactions: Transaction[]) => {
      const today = new Date();
      const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const currentMonthTransactions = transactions.filter(
        (transaction) => new Date(transaction.date) >= firstDayOfMonth
      );

      let totalIncome = 0;
      let totalExpenses = 0;
      currentMonthTransactions.forEach((transaction) => {
        if (transaction.type === "ingreso") {
          totalIncome += transaction.amount;
        } else if (transaction.type === "gasto") {
          totalExpenses += transaction.amount;
        }
      });
      setNetFlow(totalIncome - totalExpenses);

      if (totalIncome === 0 && totalExpenses === 0) {
        setSavingsRate(null);
        const chartData: PieChartDatum[] = [
          {
            value: 100,
            type: "nodata",
            mount: "0",
            color: colors.textsAndIcons.dark,
            text: "100%",
            shiftTextX: -22,
          },
        ];
        setPieData(chartData);
        return;
      }

      if (totalIncome === 0) {
        // Sin ingreso no hay base sobre la cual calcular una tasa de
        // ahorro: (ingreso - gasto) / ingreso queda indefinido (0/0), no 0%.
        setSavingsRate(null);
        const chartData: PieChartDatum[] = [
          {
            value: 100,
            type: "expense",
            mount: totalExpenses.toString(),
            color: colors.error.main,
            text: "Sin ingresos",
            shiftTextX: -22,
          },
        ];
        setPieData(chartData);
        return;
      }

      // Tasa de ahorro real (plan §6.1): (ingreso - gasto) / ingreso. Puede
      // ser negativa (se gastó más de lo que se ingresó); se conserva sin
      // recortar para mostrarla tal cual, pero el anillo del donut -que solo
      // puede representar 0-100%- usa una versión acotada.
      const rawSavingsRate = Math.round(
        ((totalIncome - totalExpenses) / totalIncome) * 100
      );
      setSavingsRate(rawSavingsRate);

      const clampedSavingsRate = Math.max(0, Math.min(100, rawSavingsRate));
      const spentOfIncome = 100 - clampedSavingsRate;

      const chartData: PieChartDatum[] = [
        {
          value: spentOfIncome,
          type: "expense",
          mount: totalExpenses.toString(),
          color: colors.error.main,
          text: `${spentOfIncome}%`,
          shiftTextX: -22,
        },
        {
          value: clampedSavingsRate,
          type: "income",
          mount: totalIncome.toString(),
          color: colors.success,
          text: `${clampedSavingsRate}%`,
          shiftTextX: -5,
          shiftTextY: 30,
        },
      ];

      setPieData(chartData);
    },
    []
  );

  // S-02.5 (plan §6.1, fila 4): antes ordenaba ascendente y cortaba en 3,
  // así que mostraba las 3 transacciones MÁS ANTIGUAS del mes, no las
  // recientes.
  const getRecentTransactions = useCallback((transactions: Transaction[]) => {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const currentMonthTransactions = transactions.filter(
      (transaction) => new Date(transaction.date) >= firstDayOfMonth
    );
    const sortedTransactions = currentMonthTransactions.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    setRecentTransactions(sortedTransactions.slice(0, 3));
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true);
      await useStore.getState().loadTransactions();
      const userTransactions = useStore.getState().transactions;
      calculateBalanceAndChartData(userTransactions);
      getRecentTransactions(userTransactions);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      setLoading(false);
    }
  }, [calculateBalanceAndChartData, getRecentTransactions]);

  useEffect(() => {
    const unsubscribe = useStore.subscribe((state) => {
      const userTransactions = state.transactions;
      calculateBalanceAndChartData(userTransactions);
      getRecentTransactions(userTransactions);
    });

    fetchTransactions();

    return () => unsubscribe();
  }, [calculateBalanceAndChartData, getRecentTransactions, fetchTransactions]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  };

  // S-02.5 (plan §6.1, fila 3): antes mostraba dos porcentajes coloreados sin
  // etiqueta ("45%", "55%"), que era exactamente income/(income+expense) —
  // difícil de interpretar y no una tasa de ahorro. Ahora es un único dato
  // explícito, con el caso "sin ingreso" explicado en vez de omitido.
  const renderSavingsRate = () => {
    if (pieData.length === 1 && pieData[0].type === "nodata") return null;

    if (savingsRate === null) {
      return (
        <FlexBox style={styles.percentagesContainer}>
          <Typography.H6.Regular styles={{ color: colors.textsAndIcons.dark }}>
            Sin ingresos este mes: no se puede calcular una tasa de ahorro.
          </Typography.H6.Regular>
        </FlexBox>
      );
    }

    return (
      <FlexBox style={styles.percentagesContainer}>
        <View
          style={[
            styles.colorIndicator,
            {
              backgroundColor:
                savingsRate >= 0 ? colors.success : colors.error.main,
            },
          ]}
        />
        <Typography.H6.SemiBold
          styles={{
            color: savingsRate >= 0 ? colors.success : colors.error.main,
          }}
        >
          {savingsRate >= 0
            ? `Tasa de ahorro: ${savingsRate}%`
            : `Gastaste ${Math.abs(savingsRate)}% más de lo que ingresaste`}
        </Typography.H6.SemiBold>
      </FlexBox>
    );
  };

  return (
    <View style={styles.primaryContainer}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary.medium]}
            progressBackgroundColor={colors.backgrounds.medium}
          />
        }
      >
        <FlexBox style={styles.balanceContainer}>
          <Typography.P2.Regular>
            ¡Hola,{" "}
            {<Typography.P2.SemiBold>{displayName}</Typography.P2.SemiBold>}!
          </Typography.P2.Regular>
          <Typography.H6.Regular>Flujo neto de este mes:</Typography.H6.Regular>
          {!loading ? (
            <Typography.H1
              styles={{ color: colors.primary.medium, marginTop: 5 }}
            >
              {netFlow < 0 ? "-" : ""}
              {transformToCurrency(Math.abs(netFlow).toString())} COP
            </Typography.H1>
          ) : (
            <ActivityIndicator
              size="large"
              color={colors.primary.medium}
              style={{ marginTop: 18 }}
            />
          )}
        </FlexBox>
        <View style={styles.secondContainer}>
          <Typography.H5.SemiBold>
            Ingresos vs gastos del mes
          </Typography.H5.SemiBold>
          {!loading ? (
            <>
              {renderSavingsRate()}
              <DonutChartHome data={pieData} />
            </>
          ) : (
            <FlexBox style={{ marginVertical: 157 }}>
              <ActivityIndicator size="large" color={colors.primary.medium} />
            </FlexBox>
          )}
          <FlexBox style={styles.transactionsRecentsContainer}>
            <Typography.H5.SemiBold>
              Transacciones recientes
            </Typography.H5.SemiBold>
            {!loading ? (
              <FlexBox style={{ gap: 10, width: "100%" }}>
                {recentTransactions.length > 0 ? (
                  recentTransactions.map((transaction) => (
                    <TransactionCard
                      key={transaction.id}
                      transaction={transaction}
                      categoryName={getCategoryTransaction(
                        transaction.category,
                        categories
                      )}
                      withoutActions
                    />
                  ))
                ) : (
                  <FlexBox
                    style={{
                      justifyContent: "center",
                      marginTop: 10,
                      width: "50%",
                      minWidth: 200,
                      alignItems: "center",
                      alignSelf: "center",
                    }}
                  >
                    <MaterialCommunityIcons
                      name="alert-plus-outline"
                      size={50}
                      color={colors.textsAndIcons.dark}
                    />
                    <Typography.P2.Regular
                      styles={{
                        textAlign: "center",
                        color: colors.textsAndIcons.dark,
                        letterSpacing: 1,
                      }}
                    >
                      Agrega tu primera transacción.
                    </Typography.P2.Regular>
                  </FlexBox>
                )}
              </FlexBox>
            ) : (
              <FlexBox style={{ marginVertical: 20 }}>
                <ActivityIndicator size="large" color={colors.primary.medium} />
              </FlexBox>
            )}
            {recentTransactions.length > 0 && (
              <AppButton
                variant="text-icon"
                nameIcon="chevron-right"
                textAndIconColor={colors.primary.main}
                title="Ver más"
                onPress={() => {
                  navigation.navigate("Home", {
                    screen: "Transacciones",
                  });
                }}
              />
            )}
          </FlexBox>
          {/* <NotificationCard
            title="¡Vence pronto!"
            description="Pago cuota deuda 1 - 10 Jul 2025"
          /> */}
        </View>
      </ScrollView>
      <SpeedFabView />
    </View>
  );
};

export default Home;

const styles = StyleSheet.create({
  primaryContainer: {
    flex: 1,
    backgroundColor: colors.backgrounds.medium,
    flexDirection: "column",
  },
  balanceContainer: {
    alignSelf: "center",
    alignItems: "center",
    top: 45,
  },
  secondContainer: {
    marginTop: 88,
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    alignItems: "center",
    padding: 24,
    marginBottom: 50,
  },
  transactionsRecentsContainer: {
    width: "100%",
    backgroundColor: colors.backgrounds.medium,
    alignItems: "center",
    borderRadius: 10,
    paddingVertical: 16,
    marginTop: 32,
    gap: 18,
  },
  percentagesContainer: {
    width: "100%",
    flexDirection: "row",
    gap: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    marginBottom: 5,
  },
  percentageItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  colorIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
