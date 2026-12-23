import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CommonActions, RouteProp, useRoute } from "@react-navigation/native";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import {
  FlatList,
  Pressable,
  RefreshControl,
  SectionList,
  SectionListRenderItemInfo,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { Feather, MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { FirebaseError } from "firebase/app";
import { ZodError } from "zod";
import { FilterChip } from "@/src/components/FilterChip";
import { BottomSheet } from "@/src/components/BottomSheet";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import StatusBadge from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import { formatMonth, formatTime } from "@/src/utils/dateFormat";
import SpeedFabView from "@/src/components/FABButtom";
import { useTheme } from "@/src/shared/theme/ThemeProvider";
import { immersiveChrome, immersiveGradient } from "@/src/shared/theme/semantic";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { describeMaskedMoney } from "@/src/domain/money";
import { useMoneyFormat } from "@/src/features/hidden-amounts/store";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { DetectionInvite } from "@/src/features/bank-alerts/DetectionInvite";
import { PendingAlertsEntry } from "@/src/features/bank-alerts/PendingAlertsEntry";
import { ExportMovements } from "@/src/features/export/ExportMovements";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import { useTransactionsList } from "@/src/features/transactions/hooks/useTransactionsList";
import {
  TRANSACTION_PERIOD_OPTIONS,
  TransactionPeriodPreset,
} from "@/src/features/transactions/transactionPeriods";
import {
  CostNatureFilter,
  TransactionStatusFilter,
  TransactionTypeFilter,
  filterTransactionsList,
} from "@/src/features/transactions/transactionListFilters";
import {
  TransactionListSection,
  groupTransactionsByDate,
} from "@/src/features/transactions/transactionGrouping";
import {
  FinanceTransaction,
  TransactionStatus,
  serializeFinanceTransaction,
} from "@/src/models/FinanceTransaction";
import { classifyLoadError, Navigation } from "@/src/utils";
import type { RootStackParamList } from "@/src/navigation";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";

type TransactionsListV2RouteProp =
  | RouteProp<RootStackParamList, "TransactionsListV2">
  | RouteProp<BottomTabParamList, "Movimientos">;
type ListPeriod = TransactionPeriodPreset | "budgetMonth";

const LOAD_CODES = new Set(["failed-precondition", "unavailable", "permission-denied"]);
type LoadOperation = "transactions-page" | "accounts" | "categories";

function useDevDrillDownError(
  operation: LoadOperation,
  error: unknown,
  updatedAt: number,
  count: number,
  page: "initial" | "next",
  hasCategory: boolean,
  order: "asc" | "desc",
) {
  const lastLogged = useRef<{ error: unknown; updatedAt: number; count: number }>(undefined);
  useEffect(() => {
    if (!__DEV__ || !error) return;
    const previous = lastLogged.current;
    if (previous?.error === error && previous.updatedAt === updatedAt && previous.count === count) return;
    lastLogged.current = { error, updatedAt, count };
    const code = error instanceof FirebaseError && LOAD_CODES.has(error.code) ? error.code : "unknown";
    // Estos códigos vienen de la lectura; un error de esquema proviene del conversor.
    const phase = code !== "unknown" ? "getDocs" : error instanceof ZodError ? "conversion" : "unknown";
    console.warn(`[Movimientos v2] Error de carga ${JSON.stringify({
      operation, code, phase, page, transactionsQuery: { hasCategory, order },
    })}`);
  }, [operation, error, updatedAt, count, page, hasCategory, order]);
}

const PAGE_SIZE = 20;
const ALL_VALUE = "";
const SEARCH_THRESHOLD = 12;

const FAB_CLEARANCE = 95 + 56 + spacing[16];

const TYPE_SEGMENT_OPTIONS: { label: string; value: TransactionTypeFilter }[] =
  [
    { label: "Todos", value: "all" },
    { label: "Ingresos", value: "income" },
    { label: "Gastos", value: "expense" },
    { label: "Transferencias", value: "transfer" },
  ];

const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: "Pendiente",
  posted: "Publicada",
  void: "Anulada",
};

const STATUS_FILTER_OPTIONS: {
  label: string;
  value: TransactionStatusFilter;
}[] = [
  { label: "Todas", value: "all" },
  { label: TRANSACTION_STATUS_LABELS.posted, value: "posted" },
  { label: TRANSACTION_STATUS_LABELS.void, value: "void" },
  { label: TRANSACTION_STATUS_LABELS.pending, value: "pending" },
];

const COST_NATURE_FILTER_OPTIONS: { label: string; value: CostNatureFilter }[] =
  [
    { label: "Todas", value: "all" },
    { label: "Fijo", value: "fixed" },
    { label: "Variable", value: "variable" },
  ];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .toLowerCase();

const TransactionRow = React.memo(
  ({
    transaction,
    accountName,
    categoryName,
    sourceAccountName,
    destinationAccountName,
    timezone,
    onPress,
  }: {
    transaction: FinanceTransaction;
    accountName?: string;
    categoryName?: string;
    sourceAccountName?: string;
    destinationAccountName?: string;
    timezone: string;
    onPress: (transaction: FinanceTransaction) => void;
  }) => {
    const theme = useTheme();
    const money = useMoneyFormat();
    const isTransfer = transaction.type === "transfer";
    const isIncome = transaction.type === "income";
    const isVoid = transaction.status === "void";

    const title = isTransfer
      ? "Transferencia"
      : transaction.payee?.trim() ||
        categoryName ||
        (isIncome ? "Ingreso" : "Gasto");

    const subtitle = isTransfer
      ? `${sourceAccountName ?? "Cuenta"} → ${destinationAccountName ?? "Cuenta"}`
      : [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta";

    const amountTone = isVoid
      ? theme.colors.textMuted
      : isTransfer
        ? theme.colors.textPrimary
        : isIncome
          ? theme.colors.income
          : theme.colors.expense;
    const amountPrefix = isTransfer ? "" : isIncome ? "+" : "-";
    const formattedAmount = `${amountPrefix}${money(transaction.amountMinor, transaction.currency)}`;
    const timeLabel = formatTime(transaction.occurredAt, timezone);

    return (
      <Pressable
        onPress={() => onPress(transaction)}
        accessibilityRole="button"
        accessibilityLabel={describeMaskedMoney(`${title}, ${subtitle}, ${timeLabel}, ${formattedAmount}${
          isVoid ? ", anulada" : transaction.status === "pending" ? ", pendiente" : ""
        }`)}
        style={({ pressed }) => [
          styles.row,
          { borderBottomColor: theme.colors.borderSubtle },
          pressed && { opacity: 0.7 },
        ]}
      >
        <View
          style={[
            styles.rowIcon,
            { backgroundColor: isIncome && !isVoid ? theme.colors.brandSubtle : theme.colors.surfaceCard },
          ]}
        >
          <Feather
            name={
              isTransfer
                 ? "repeat"
                : isIncome
                   ? "arrow-down-left"
                   : "arrow-up-right"
            }
            size={22}
            color={isIncome && !isVoid ? theme.colors.brandText : theme.colors.textSecondary}
            importantForAccessibility="no"
          />
        </View>
        <View style={styles.rowBody}>
          <View style={styles.rowTitle}>
            <Typography.BodyMedium
              styles={{
                color: theme.colors.textPrimary,
                flexGrow: 1,
                flexBasis: 100,
              }}
            >
              {title}
            </Typography.BodyMedium>
            <Typography.BodyMedium
              styles={{
                color: amountTone,
                fontFamily: "Figtree_SemiBold",
                fontVariant: ["tabular-nums"],
              }}
            >
              {formattedAmount}
            </Typography.BodyMedium>
          </View>
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>
            {subtitle}
          </Typography.Caption>
          <View style={styles.rowMeta}>
            <Typography.Caption styles={{ color: theme.colors.textMuted }}>
              {timeLabel}
            </Typography.Caption>
            {isVoid ? (
              <StatusBadge label="Anulada" tone="negative" icon="block" />
            ) : null}
            {transaction.status === "pending" ? (
              <StatusBadge label="Pendiente" tone="warning" icon="schedule" />
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  },
);
TransactionRow.displayName = "TransactionRow";

interface FilterSheetOption<T extends string> {
  label: string;
  value: T;
}

const FilterSheetChip = <T extends string>({
  label,
  options,
  value,
  allValue,
  onChange,
  testID,
  compact = false,
}: {
  label: string;
  options: FilterSheetOption<T>[];
  value: T;
  allValue: T;
  onChange: (value: T) => void;
  testID?: string;
  compact?: boolean;
}) => {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");

  const selectedOption = options.find((option) => option.value === value);
  const chipLabel =
    value === allValue || !selectedOption
      ? label
      : `${label}: ${selectedOption.label}`;
  const searchable = options.length > SEARCH_THRESHOLD;
  const filteredOptions = useMemo(() => {
    if (!searchable || query.trim() === "") return options;
    const needle = normalize(query);
    return options.filter((option) => normalize(option.label).includes(needle));
  }, [options, query, searchable]);

  const close = () => {
    setVisible(false);
    setQuery("");
  };

  return (
    <>
      {compact ? <Pressable onPress={() => setVisible(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${selectedOption?.label ?? label}`} accessibilityState={{ expanded: visible }} testID={testID} style={({ pressed }) => [styles.periodTrigger, pressed && { opacity: 0.65 }]}>
        <Feather name="calendar" size={16} color={theme.colors.textSecondary} importantForAccessibility="no" />
        <Typography.LabelMedium styles={{ color: theme.colors.textSecondary, flexShrink: 1 }}>{selectedOption?.label ?? label}</Typography.LabelMedium>
        <Feather name="chevron-down" size={15} color={theme.colors.textMuted} importantForAccessibility="no" />
      </Pressable> : <FilterChip
        appearance="subtle"
        label={chipLabel}
        selected={value !== allValue}
        onPress={() => setVisible(true)}
        onClear={value !== allValue ? () => onChange(allValue) : undefined}
        testID={testID}
      />}
      <BottomSheet
        visible={visible}
        onClose={close}
        title={label}
        keyboardAware={searchable}
        testID={testID ? `${testID}-sheet` : undefined}
      >
        {searchable ? (
          <View
            style={[
              styles.sheetSearchRow,
              { borderColor: theme.colors.borderSubtle },
            ]}
          >
            <MaterialIcons
              name="search"
              size={20}
              color={theme.colors.textMuted}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar..."
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.sheetSearchInput,
                { color: theme.colors.textPrimary },
              ]}
              accessibilityLabel={`Buscar ${label.toLowerCase()}`}
            />
          </View>
        ) : null}
        <FlatList
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          data={filteredOptions}
          keyExtractor={(option) => option.value}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const isSelected = item.value === value;
            return (
              <Pressable
                onPress={() => {
                  onChange(item.value);
                  close();
                }}
                accessibilityRole="menuitem"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.sheetOption,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Typography.BodyLarge
                  styles={{
                    flex: 1,
                    color: isSelected
                      ? theme.colors.brandPrimary
                      : theme.colors.textPrimary,
                  }}
                >
                  {item.label}
                </Typography.BodyLarge>
                {isSelected ? (
                  <MaterialIcons
                    name="check"
                    size={20}
                    color={theme.colors.brandPrimary}
                  />
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            searchable && query.trim() !== "" ? (
              <Typography.BodyMedium
                styles={{ color: theme.colors.textMuted, padding: spacing[20] }}
              >
                {`No se encontraron resultados para "${query}".`}
              </Typography.BodyMedium>
            ) : null
          }
        />
      </BottomSheet>
    </>
  );
};

const TransactionsListV2 = () => {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const navigation = Navigation();
  const route = useRoute<TransactionsListV2RouteProp>();
  const { activeSpace, activeSpaceId } = useActiveSpace();
  const showRegister = activeSpace?.role !== "viewer";
  const dockRegister = showRegister && width / fontScale <= 240;
  const floatRegister = showRegister && !dockRegister;
  const originSpaceId = useRef(activeSpaceId);
  // The two routes that show this screen take different params.
  const isDrillDown = route.name === "TransactionsListV2";
  const listParams = route.name === "TransactionsListV2" ? route.params : undefined;
  const bankAlertTray = route.name === "Movimientos" ? route.params?.bankAlertTray : undefined;
  const clearBankAlertTray = useCallback(() => {
    navigation.dispatch({ ...CommonActions.setParams({ bankAlertTray: undefined }), source: route.key });
  }, [navigation, route.key]);
  const routeMonth = activeSpaceId === originSpaceId.current
    ? listParams?.reportMonth ?? listParams?.budgetMonth
    : undefined;
  const periodOptions: FilterSheetOption<ListPeriod>[] = routeMonth
    ? [{ label: formatMonth(routeMonth.periodKey), value: "budgetMonth" }, ...TRANSACTION_PERIOD_OPTIONS]
    : TRANSACTION_PERIOD_OPTIONS;
  const timezone =
    activeSpace?.space.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  const [searchText, setSearchText] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [period, setPeriod] = useState<ListPeriod>(
    routeMonth ? "budgetMonth" : listParams?.period ?? "all",
  );
  const [accountId, setAccountId] = useState(ALL_VALUE);
  const [categoryId, setCategoryId] = useState(
    listParams?.categoryId ?? ALL_VALUE,
  );
  const [type, setType] = useState<TransactionTypeFilter>(
    listParams?.type ?? "all",
  );
  const [status, setStatus] = useState<TransactionStatusFilter>(
    listParams?.status ?? "all",
  );
  const [costNature, setCostNature] = useState<CostNatureFilter>(
    listParams?.costNature ?? "all",
  );
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [refreshing, setRefreshing] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const isFirstSpaceEffect = useRef(true);

  useEffect(() => {
    if (isFirstSpaceEffect.current) {
      isFirstSpaceEffect.current = false;
      return;
    }
    setSearchText("");
    setPeriod("all");
    setAccountId(ALL_VALUE);
    setCategoryId(ALL_VALUE);
    setType("all");
    setStatus("all");
    setCostNature("all");
    setOrder("desc");
  }, [activeSpaceId]);

  const accountsQuery = useAccounts();
  const categoriesQuery = useSpaceCategories();
  const transactionsQuery = useTransactionsList(
    {
      accountId: accountId || undefined,
      categoryId: categoryId || undefined,
      period: period === "budgetMonth" ? "all" : period,
      ...(period === "budgetMonth" && routeMonth ? { budgetMonth: routeMonth } : {}),
      order,
    },
    PAGE_SIZE,
  );
  useDevDrillDownError(
    "transactions-page",
    isDrillDown && (transactionsQuery.isLoadingError || transactionsQuery.isFetchNextPageError)
      ? transactionsQuery.error : null,
    transactionsQuery.errorUpdatedAt, transactionsQuery.errorUpdateCount,
    transactionsQuery.isFetchNextPageError ? "next" : "initial", !!categoryId, order,
  );
  useDevDrillDownError(
    "accounts", isDrillDown && accountsQuery.isLoadingError ? accountsQuery.error : null,
    accountsQuery.errorUpdatedAt, accountsQuery.errorUpdateCount, "initial", !!categoryId, order,
  );
  useDevDrillDownError(
    "categories", isDrillDown && categoriesQuery.isLoadingError ? categoriesQuery.error : null,
    categoriesQuery.errorUpdatedAt, categoriesQuery.errorUpdateCount, "initial", !!categoryId, order,
  );

  const accounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const accountNameById = useMemo(
    () =>
      Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts],
  );
  const categoryNameById = useMemo(
    () =>
      Object.fromEntries(
        categories.map((category) => [category.id, category.name]),
      ),
    [categories],
  );

  const accountFilterOptions = useMemo(
    () => [
      { label: "Todas las cuentas", value: ALL_VALUE },
      ...accounts.map((account) => ({
        label: account.archivedAt
          ? `${account.name} (archivada)`
          : account.name,
        value: account.id,
      })),
    ],
    [accounts],
  );
  const categoryFilterOptions = useMemo(
    () => [
      { label: "Todas las categorías", value: ALL_VALUE },
      ...categories.map((category) => ({
        label: category.archivedAt
          ? `${category.name} (archivada)`
          : category.name,
        value: category.id,
      })),
    ],
    [categories],
  );

  const allLoadedTransactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [transactionsQuery.data],
  );

  const visibleTransactions = useMemo(
    () =>
      filterTransactionsList(allLoadedTransactions, {
        searchText,
        type,
        status,
        costNature,
        accountNameById,
        categoryNameById,
      }),
    [
      allLoadedTransactions,
      searchText,
      type,
      status,
      costNature,
      accountNameById,
      categoryNameById,
    ],
  );
  const sections = useMemo(
    () => groupTransactionsByDate(visibleTransactions, timezone),
    [visibleTransactions, timezone],
  );

  const handleOpenDetail = useCallback(
    (transaction: FinanceTransaction) => {
      navigation.navigate("TransactionDetailV2", {
        transaction: serializeFinanceTransaction(transaction),
      });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({
      item,
    }: SectionListRenderItemInfo<
      FinanceTransaction,
      TransactionListSection
    >) => (
      <TransactionRow
        transaction={item}
        accountName={
          item.accountId ? accountNameById[item.accountId] : undefined
        }
        categoryName={
          item.categoryId ? categoryNameById[item.categoryId] : undefined
        }
        sourceAccountName={
          item.sourceAccountId
            ? accountNameById[item.sourceAccountId]
            : undefined
        }
        destinationAccountName={
          item.destinationAccountId
            ? accountNameById[item.destinationAccountId]
            : undefined
        }
        timezone={timezone}
        onPress={handleOpenDetail}
      />
    ),
    [accountNameById, categoryNameById, timezone, handleOpenDetail],
  );

  // The tab and its title share a name. Opened from elsewhere, the title says which part is on screen.
  const title = !isDrillDown ? "Historial"
    : categoryId && categoryNameById[categoryId] ? categoryNameById[categoryId]
    : type !== "expense" ? "Movimientos"
    : costNature === "fixed" ? "Gastos fijos"
    : costNature === "variable" ? "Gastos variables"
    : "Gastos";
  // Same size as every screen with a back button: a long category name fits beside «Exportar».
  const Title = isDrillDown ? Typography.TitleMedium : Typography.TitleLarge;

  const renderSectionHeader = useCallback(
    ({ section }: { section: TransactionListSection }) => (
      <Typography.LabelMedium
        styles={[
          styles.sectionHeader,
          {
            color: theme.colors.textMuted,
            backgroundColor: theme.colors.surfaceBase,
          },
        ]}
      >
        {section.label}
      </Typography.LabelMedium>
    ),
    [theme],
  );

  const loadNextPage = useCallback(() => {
    if (transactionsQuery.hasNextPage && !transactionsQuery.isFetching) {
      return transactionsQuery.fetchNextPage({ cancelRefetch: false });
    }
  }, [transactionsQuery]);
  const nextPageFailed = transactionsQuery.isFetchNextPageError;
  const hasUnseenPages = transactionsQuery.hasNextPage || nextPageFailed;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await transactionsQuery.refetch();
    setRefreshing(false);
  }, [transactionsQuery]);

  // Si nunca llegó una página, el error de la consulta principal tiene
  // prioridad: un fallo de conexión no equivale a cero movimientos.
  const missingTransactions = !!transactionsQuery.error && !transactionsQuery.data;
  const loadError = missingTransactions
    ? transactionsQuery.error
    : accountsQuery.error ?? categoriesQuery.error ??
      (nextPageFailed ? null : transactionsQuery.error);
  const hasNoData = allLoadedTransactions.length === 0;
  const isInitialLoading =
    (accountsQuery.isLoading ||
      categoriesQuery.isLoading ||
      transactionsQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = missingTransactions || (!!loadError && !offline && hasNoData);

  const hasActiveFilter =
    !!searchText.trim() ||
    !!accountId ||
    !!categoryId ||
    period !== "all" ||
    type !== "all" ||
    status !== "all" ||
    costNature !== "all";

  const activeFilterCount = [
    period !== "all",
    !!accountId,
    !!categoryId,
    type !== "all",
    status !== "all",
    costNature !== "all",
  ].filter(Boolean).length;

  const clearFilters = () => {
    setPeriod("all");
    setAccountId(ALL_VALUE);
    setCategoryId(ALL_VALUE);
    setType("all");
    setStatus("all");
    setCostNature("all");
  };

  const toggleOrder = () =>
    setOrder((current) => (current === "desc" ? "asc" : "desc"));

  const searchField = (
      <View
        style={[
          styles.search,
          {
            backgroundColor: immersiveChrome.surface,
            borderColor: immersiveChrome.border,
          },
        ]}
      >
        <MaterialIcons
          name="search"
          size={22}
          color={theme.colors.textMuted}
          importantForAccessibility="no"
        />
        <TextInput
          accessibilityLabel="Buscar"
          placeholder="Buscar movimientos"
          placeholderTextColor={theme.colors.textSecondary}
          value={searchText}
          onChangeText={setSearchText}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={[styles.searchInput, { color: theme.colors.textPrimary }]}
          returnKeyType="search"
        />
        {searchText ? (
          <Pressable
            onPress={() => setSearchText("")}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
            style={styles.searchClear}
          >
            <MaterialIcons
              name="close"
              size={20}
              color={theme.colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
  );

  const listHeader = (
    <View style={styles.filters}>
      <View
        style={[
          styles.typeSegments,
          { borderBottomColor: theme.colors.borderSubtle },
        ]}
      >
        {TYPE_SEGMENT_OPTIONS.map((option) => (
          <Pressable
            key={option.value}
            onPress={() => setType(option.value)}
            testID={`filter-chip-type-${option.value}`}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: type === option.value }}
            style={({ pressed }) => [
              styles.typeSegment,
              {
                borderBottomColor:
                  type === option.value
                    ? theme.colors.brandPrimary
                    : "transparent",
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Typography.LabelMedium
              styles={{
                color:
                  type === option.value
                    ? theme.colors.brandText
                    : theme.colors.textSecondary,
                fontSize: 14,
              }}
            >
              {option.label}
            </Typography.LabelMedium>
          </Pressable>
        ))}
      </View>

      <View style={styles.filterToolbar}>
        <FilterSheetChip
          compact
          label="Periodo"
          options={periodOptions}
          value={period}
          allValue="all"
          onChange={setPeriod}
          testID="filter-chip-period"
        />
        <Pressable
          onPress={() => setFiltersExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={`Filtros, ${activeFilterCount} activos`}
          accessibilityState={{ expanded: filtersExpanded }}
          style={({ pressed }) => [
            styles.filterToggle,
            {
              borderColor: theme.colors.borderSubtle,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Feather name="sliders" size={16} color={theme.colors.brandText} importantForAccessibility="no" />
          <Typography.LabelMedium
            styles={{ color: theme.colors.textSecondary }}
          >
            Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </Typography.LabelMedium>
          <Feather
            name={filtersExpanded ? "chevron-up" : "chevron-down"}
            size={15}
            color={theme.colors.textMuted}
            importantForAccessibility="no"
          />
        </Pressable>
      </View>
      {filtersExpanded ? (
        <View
          style={[
            styles.advancedFilters,
            {
              backgroundColor: theme.colors.surfaceCard,
              borderColor: theme.colors.borderSubtle,
            },
          ]}
        >
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>
            Se aplican al elegir una opción
          </Typography.Caption>
          <View style={styles.chipRow}>
            <FilterSheetChip
              label="Cuenta"
              options={accountFilterOptions}
              value={accountId}
              allValue={ALL_VALUE}
              onChange={setAccountId}
              testID="filter-chip-account"
            />
            <FilterSheetChip
              label="Categoría"
              options={categoryFilterOptions}
              value={categoryId}
              allValue={ALL_VALUE}
              onChange={setCategoryId}
              testID="filter-chip-category"
            />
            <FilterSheetChip
              label="Estado"
              options={STATUS_FILTER_OPTIONS}
              value={status}
              allValue="all"
              onChange={setStatus}
              testID="filter-chip-status"
            />
            <FilterSheetChip
              label="Naturaleza"
              options={COST_NATURE_FILTER_OPTIONS}
              value={costNature}
              allValue="all"
              onChange={setCostNature}
              testID="filter-chip-costnature"
            />
          </View>
        </View>
      ) : null}
      {!filtersExpanded &&
      (accountId || categoryId || status !== "all" || costNature !== "all") ? (
        <Typography.Caption styles={{ color: theme.colors.textSecondary }}>
          {[
            accountId
              ? `Cuenta: ${accountNameById[accountId] ?? "Seleccionada"}`
              : null,
            categoryId
              ? `Categoría: ${categoryNameById[categoryId] ?? "Seleccionada"}`
              : null,
            status !== "all"
              ? `Estado: ${TRANSACTION_STATUS_LABELS[status]}`
              : null,
            costNature !== "all"
              ? `Naturaleza: ${costNature === "fixed" ? "Fijo" : "Variable"}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Typography.Caption>
      ) : null}
      {filtersExpanded || activeFilterCount > 0 ? <View style={styles.filterToolbar}>
        <Pressable
          onPress={toggleOrder}
          testID="filter-chip-order"
          accessibilityRole="button"
          accessibilityLabel={
            order === "desc"
              ? "Más recientes, cambiar orden"
              : "Más antiguas, cambiar orden"
          }
          style={styles.sortButton}
        >
          <MaterialIcons name="sort" size={18} color={theme.colors.textMuted} />
          <Typography.Caption styles={{ color: theme.colors.textMuted }}>
            {order === "desc" ? "Más recientes" : "Más antiguas"}
          </Typography.Caption>
        </Pressable>
        {activeFilterCount > 0 && (sections.length > 0 || !hasUnseenPages) ? (
          <Pressable
            onPress={clearFilters}
            accessibilityRole="button"
            accessibilityLabel={`Limpiar ${activeFilterCount} filtros activos`}
            style={styles.clearButton}
          >
            <Typography.LabelMedium
              styles={{ color: theme.colors.brandPrimary }}
            >
              Limpiar ({activeFilterCount})
            </Typography.LabelMedium>
          </Pressable>
        ) : null}
      </View> : null}

      {offline && <OfflineBanner />}
      {/* It scrolls away with the movements. Hidden, not removed, so it comes back without reading again. */}
      {isDrillDown ? null : <DetectionInvite traySpaceId={bankAlertTray} hidden={searchFocused || hasActiveFilter} />}
    </View>
  );

  return (
    <>
      <SpaceScreen
        keyboardAware
        style={{
          backgroundColor: theme.colors.surfaceBase,
          paddingBottom: floatRegister ? 0 : tabBarHeight,
        }}
        background={<LinearGradient colors={immersiveGradient} locations={[0, 0.3, 1]} style={StyleSheet.absoluteFill} />}
        footer={dockRegister ? <SpeedFabView extended docked /> : undefined}
        footerStyle={{ backgroundColor: theme.colors.surfaceBase }}
      >
        <View style={styles.hero}>
        <View style={styles.heroTitleRow}>
          {isDrillDown ? (
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Atrás"
              style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
            >
              <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
            </Pressable>
          ) : null}
          <Title
            accessibilityRole="header"
            styles={{
              color: theme.colors.textPrimary,
              paddingTop: spacing[8],
              paddingBottom: spacing[16],
              flex: 1,
            }}
          >
            {title}
          </Title>
          {activeSpace && accountsQuery.data && categoriesQuery.data ? (
            <ExportMovements key={activeSpace.space.id} space={activeSpace.space} accounts={accounts} categories={categories} initialMonth={routeMonth?.periodKey} />
          ) : null}
        </View>
        {searchField}
        {isDrillDown ? null : <PendingAlertsEntry traySpaceId={bankAlertTray} onTrayHandled={clearBankAlertTray} />}
        </View>
        <View style={[styles.ledger, { backgroundColor: theme.colors.surfaceBase }]}>
        {hasBlockingError ? (
          <ErrorState
            message={offline ? "No pudimos conectar para cargar los movimientos." : message}
            onRetry={() => {
              accountsQuery.refetch();
              categoriesQuery.refetch();
              transactionsQuery.refetch();
            }}
          />
        ) : isInitialLoading ? (
          <View style={styles.skeletonList}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.skeletonRow}>
                <Skeleton width={40} height={40} borderRadius={16} />
                <View style={{ flex: 1, gap: spacing[8] }}>
                  <Skeleton width="60%" height={14} />
                  <Skeleton width="40%" height={12} />
                </View>
                <Skeleton width={60} height={16} />
              </View>
            ))}
          </View>
        ) : (
          <SectionList
            sections={sections}
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            ListHeaderComponent={listHeader}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            ListEmptyComponent={hasUnseenPages ? (
              nextPageFailed ? null : (
                <View style={styles.emptyWrap}>
                  <Typography.BodyMedium styles={{ color: theme.colors.textSecondary }}>
                    Quedan movimientos por revisar.
                  </Typography.BodyMedium>
                </View>
              )
            ) : (
              <View style={styles.emptyWrap}>
                <EmptyState
                  icon={hasActiveFilter ? "search" : "receipt-long"}
                  title={
                    hasActiveFilter
                      ? "Sin resultados"
                      : "Aún no tienes movimientos."
                  }
                  description={
                    hasActiveFilter
                      ? "Ningún movimiento coincide con la búsqueda o los filtros."
                      : "Registra un ingreso, gasto o transferencia."
                  }
                  actionLabel={hasActiveFilter ? "Limpiar búsqueda y filtros" : undefined}
                  onAction={hasActiveFilter ? () => { setSearchText(""); clearFilters(); } : undefined}
                />
              </View>
            )}
            ListFooterComponent={
              transactionsQuery.isFetchingNextPage ? (
                <View style={{ paddingVertical: spacing[16] }}>
                  <Skeleton width="100%" height={14} />
                </View>
              ) : nextPageFailed ? (
                <ErrorState message="No pudimos cargar más movimientos." onRetry={loadNextPage} />
              ) : transactionsQuery.hasNextPage ? (
                <Pressable onPress={loadNextPage} accessibilityRole="button" accessibilityLabel="Cargar más movimientos" style={styles.loadMore}>
                  <Typography.LabelMedium styles={{ color: theme.colors.brandText }}>Cargar más movimientos</Typography.LabelMedium>
                </Pressable>
              ) : null
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[theme.colors.brandPrimary]}
                progressBackgroundColor={theme.colors.surfaceCard}
              />
            }
            onEndReached={sections.length > 0 && !nextPageFailed ? loadNextPage : undefined}
            onEndReachedThreshold={0.4}
            initialNumToRender={15}
            maxToRenderPerBatch={15}
            windowSize={10}
            removeClippedSubviews
            contentContainerStyle={floatRegister ? styles.floatingClearance : undefined}
          />
        )}
        </View>
      </SpaceScreen>
      {floatRegister ? <SpeedFabView extended /> : null}
    </>
  );
};

export default TransactionsListV2;

const styles = StyleSheet.create({
  hero: { paddingBottom: 20, gap: 8 },
  heroTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing[8] },
  // The bottom margin lines it up with the title, which carries more space below than above.
  backButton: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: immersiveChrome.surface, marginRight: 8, marginBottom: 8 },
  backPressed: { opacity: 0.65 },
  ledger: { flex: 1, marginHorizontal: -16, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden", paddingHorizontal: 20, paddingTop: 8 },
  periodTrigger: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, flexShrink: 1, paddingRight: 8 },
  loadMore: { minHeight: 56, alignItems: "center", justifyContent: "center", marginTop: 16 },
  floatingClearance: {
    paddingBottom: FAB_CLEARANCE,
  },
  filters: {
    gap: spacing[12],
    paddingBottom: spacing[4],
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: "Figtree_Regular",
    fontSize: 14,
    paddingVertical: 8,
  },
  searchClear: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  typeSegments: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    padding: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  typeSegment: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
    borderBottomWidth: 2,
  },
  filterToolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  filterToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    borderWidth: 0,
    paddingHorizontal: 4,
  },
  advancedFilters: { padding: 12, gap: 8, borderRadius: 16, borderWidth: 1 },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  rowTitle: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    gap: 4,
    justifyContent: "space-between",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[8],
    alignItems: "center",
  },
  clearButton: {
    paddingHorizontal: spacing[8],
    minHeight: 48,
    justifyContent: "center",
  },
  sectionHeader: {
    paddingTop: spacing[16],
    paddingBottom: spacing[8],
    fontSize: 14,
    letterSpacing: 0.3,
  },
  emptyWrap: {
    marginTop: spacing[40],
  },
  skeletonList: {
    gap: spacing[16],
    marginTop: spacing[16],
  },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[12],
    paddingVertical: spacing[16],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: {
    flex: 1,
    gap: spacing[4],
  },
  rowMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing[8],
  },
  sheetSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[8],
    marginHorizontal: spacing[20],
    marginTop: spacing[16],
    marginBottom: spacing[8],
    paddingHorizontal: spacing[16],
    height: 44,
    borderRadius: radius.control,
    borderWidth: 1,
  },
  sheetSearchInput: {
    flex: 1,
    fontSize: 16,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: spacing[20],
    gap: spacing[8],
  },
});
