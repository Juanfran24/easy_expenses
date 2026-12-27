import React, { useCallback, useEffect, useState } from "react";
import {
  StyleSheet,
  ScrollView,
  Platform,
  View,
  RefreshControl,
} from "react-native";
import colors from "@/src/constants/colors";
import { FlexBox } from "@/src/components/FlexBox";
import TransactionCard from "@/src/components/TransactionCard";
import * as Haptics from "expo-haptics";
import TransactionTabs from "@/src/components/TransactionTabs";
import { AppComboBox } from "@/src/components/Inputs/AppComboBox";
import SpeedFabView from "@/src/components/FABButtom";
import { deleteTransaction } from "@/src/services/transactions";
import Typography from "@/src/components/Typography";
import { getCategoryTransaction } from "@/src/utils";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { LegacyTransactionRoutes } from "./CreateAndEdit";
import { AppButton } from "@/src/components/AppButton";
import EmptyState from "@/src/components/EmptyState";
import ErrorState from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import { useStore } from "@/src/store";
import { useCategories } from "@/src/features/categories";
import { serializeTransaction } from "@/src/models/Transaction";

const TRANSACTION_TABS = [
  { id: "income", title: "Ingresos" },
  { id: "expense", title: "Gastos" },
];

const PAYMENT_TYPES = [
  { label: "Tipo de pago", value: "all" },
  { label: "Efectivo", value: "cash" },
  { label: "Electrónico", value: "electronic" },
];

const SORT_OPTIONS = [
  { label: "Más reciente", value: "newest" },
  { label: "Más antiguo", value: "oldest" },
];

const Transactions = () => {
  const navigation = useNavigation<NativeStackNavigationProp<LegacyTransactionRoutes>>();
  const [selectedTabId, setSelectedTabId] = useState<string>("income");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedPaymentType, setSelectedPaymentType] = useState<string>("all");
  const [selectedSort, setSelectedSort] = useState<string>("newest");
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);

  const { data: categories = [] } = useCategories();
  const transactions = useStore((state) => state.transactions);
  const transactionsLoading = useStore((state) => state.transactionsLoading);
  const transactionsError = useStore((state) => state.transactionsError);

  const handleTabChange = (tabId: string) => {
    if (Platform.OS === "web") return setSelectedTabId(tabId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedTabId(tabId);
  };

  const fetchTransactions = useCallback(async () => {
    await useStore.getState().loadTransactions();
  }, []);

  const handleDeleteTransaction = async (id: string) => {
    try {
      await deleteTransaction(id);
      const store = useStore.getState();
      const updatedTransactions = store.transactions.filter(
        (tx) => tx.id !== id
      );
      store.setTransactionList(updatedTransactions);
    } catch (error) {
      console.error("Error al eliminar la transacción:", error);
    }
  };

  const confirmDeleteTransaction = (id: string) => {
    setTransactionToDelete(id);
    setIsModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (transactionToDelete) {
      await handleDeleteTransaction(transactionToDelete);
      setTransactionToDelete(null);
      setIsModalVisible(false);
    }
  };

  const getFilteredTransactions = () => {
    return transactions
      .filter((transaction) => {
        const tabType = selectedTabId === "income" ? "ingreso" : "gasto";
        if (transaction.type !== tabType) return false;
        if (
          selectedCategory !== "all" &&
          transaction.category !== selectedCategory
        )
          return false;
        if (
          selectedPaymentType !== "all" &&
          transaction.paymentMethod !== selectedPaymentType
        )
          return false;
        return true;
      })
      .sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return selectedSort === "newest" ? dateB - dateA : dateA - dateB;
      });
  };

  const getCategoryItems = () => {
    const tabType = selectedTabId === "income" ? "Ingreso" : "Gasto";
    const filteredCategories = categories.filter(
      (category) => category.type === tabType
    );

    const categoryItems = filteredCategories.map((category) => ({
      label: category.name,
      value: category.id || "",
    }));

    return [{ label: "Categorías", value: "all" }, ...categoryItems];
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await useStore.getState().loadTransactions();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  return (
    <>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary.medium]}
            progressBackgroundColor={colors.backgrounds.medium}
          />
        }
      >
        <TransactionTabs
          tabs={TRANSACTION_TABS}
          selectedTabId={selectedTabId}
          onTabChange={handleTabChange}
        />

        <FlexBox style={styles.filterContainer}>
          <FlexBox style={{ flexDirection: "row", gap: 15 }}>
            <AppComboBox
              label="Categoría"
              value={selectedCategory}
              items={getCategoryItems()}
              onSelect={(item) => setSelectedCategory(item.value)}
              dropdownAlign="left"
            />
            <AppComboBox
              label="Tipo de pago"
              value={selectedPaymentType}
              items={PAYMENT_TYPES}
              onSelect={(item) => setSelectedPaymentType(item.value)}
              dropdownAlign="left"
            />
          </FlexBox>
          <FlexBox style={{ alignSelf: "flex-end" }}>
            <AppComboBox
              icon="sort"
              iconOnly
              value={selectedSort}
              items={SORT_OPTIONS}
              onSelect={(item) => setSelectedSort(item.value)}
              dropdownAlign="right"
            />
          </FlexBox>
        </FlexBox>

        <FlexBox style={{ flex: 1, paddingLeft: 16, paddingRight: 16 }}>
          {/* anexo UI/UX §7.1: primera carga -> skeleton, nunca "sin datos"
              con la query pendiente. Solo aplica sin datos previos: durante
              un refresh (transactions.length > 0) el pull-to-refresh nativo
              de arriba ya cumple "mantener contenido anterior y mostrar
              progreso discreto". */}
          {transactionsLoading && transactions.length === 0 && !transactionsError ? (
            <FlexBox style={{ gap: 16, marginTop: 8 }}>
              {[0, 1, 2, 3].map((i) => (
                <FlexBox
                  key={i}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
                >
                  <Skeleton width={40} height={40} borderRadius={20} />
                  <FlexBox style={{ flex: 1, gap: 8 }}>
                    <Skeleton width="60%" height={14} />
                    <Skeleton width="40%" height={12} />
                  </FlexBox>
                  <Skeleton width={60} height={16} />
                </FlexBox>
              ))}
            </FlexBox>
          ) : transactionsError && !transactionsError.offline ? (
            <ErrorState
              message={transactionsError.message}
              onRetry={() => useStore.getState().loadTransactions()}
            />
          ) : (
            <>
              {transactionsError?.offline ? <OfflineBanner /> : null}
              {getFilteredTransactions().length > 0 ? (
                getFilteredTransactions().map((transaction) => (
                  <View key={transaction.id} style={{ marginBottom: 16 }}>
                    <TransactionCard
                      transaction={transaction}
                      categoryName={getCategoryTransaction(
                        transaction.category,
                        categories
                      )}
                      onEdit={(tx) => {
                        navigation.navigate("CreateAndEditTransactions", {
                          type: tx.type,
                          isEditing: true,
                          transaction: serializeTransaction(tx),
                        });
                      }}
                      onDelete={(id) => confirmDeleteTransaction(id)}
                    />
                  </View>
                ))
              ) : (
                <FlexBox style={{ marginTop: 200 }}>
                  <EmptyState
                    icon="announcement"
                    title="Aún no tienes movimientos."
                    description="Registra un ingreso, gasto o transferencia."
                  />
                </FlexBox>
              )}
            </>
          )}
        </FlexBox>
      </ScrollView>
      <SpeedFabView />
      {isModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Typography.H6.SemiBold styles={{ marginBottom: 16 }}>
              Confirmar eliminación
            </Typography.H6.SemiBold>
            <Typography.P4.Regular styles={{ marginBottom: 24 }}>
              ¿Estás seguro de que deseas eliminar esta transacción?
            </Typography.P4.Regular>
            <FlexBox style={{ flexDirection: "row", gap: 16 }}>
              <AppButton
                title="Cancelar"
                onPress={() => setIsModalVisible(false)}
                variant="secondary"
              />
              <AppButton
                title="Eliminar"
                onPress={handleConfirmDelete}
                variant="destructive"
              />
            </FlexBox>
          </View>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  filterContainer: {
    padding: 16,
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 32,
  },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary.main,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: colors.primary.main,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    width: "80%",
    backgroundColor: colors.backgrounds.base,
    padding: 24,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
});

export default Transactions;
