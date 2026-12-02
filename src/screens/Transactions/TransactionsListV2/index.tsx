import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RouteProp, useRoute } from "@react-navigation/native";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  SectionListRenderItemInfo,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { TextField } from "@/src/components/TextField";
import { FilterChip } from "@/src/components/FilterChip";
import { BottomSheet } from "@/src/components/BottomSheet";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import Skeleton from "@/src/components/Skeleton";
import StatusBadge from "@/src/components/StatusBadge";
import Typography from "@/src/components/Typography";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import SpeedFabView from "@/src/components/FABButtom";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { spacing } from "@/src/shared/theme/spacing";
import { formatMoney } from "@/src/domain/money";
import { useAccounts } from "@/src/features/accounts";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import { SpaceSwitcher } from "@/src/features/spaces/ui/SpaceSwitcher";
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
import { RootStackParamList } from "@/src/navigation";

type TransactionsListV2RouteProp = RouteProp<RootStackParamList, "TransactionsListV2">;

const PAGE_SIZE = 20;
const ALL_VALUE = "";
const SEARCH_THRESHOLD = 12; // anexo §6.4/§8.4: buscar dentro del sheet solo con más de doce opciones.

// FAB (SpeedFabView): bottom 95 + alto 56 + margen de aire — evita que la
// última fila quede debajo del botón flotante (anexo §8.4, criterio de
// cierre "el FAB no tapa la última fila ni la navegación").
const FAB_CLEARANCE = 95 + 56 + spacing[16];

const TYPE_SEGMENT_OPTIONS: { label: string; value: TransactionTypeFilter }[] = [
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

const STATUS_FILTER_OPTIONS: { label: string; value: TransactionStatusFilter }[] = [
  { label: "Todas", value: "all" },
  { label: TRANSACTION_STATUS_LABELS.posted, value: "posted" },
  { label: TRANSACTION_STATUS_LABELS.void, value: "void" },
  { label: TRANSACTION_STATUS_LABELS.pending, value: "pending" },
];

const COST_NATURE_FILTER_OPTIONS: { label: string; value: CostNatureFilter }[] = [
  { label: "Todas", value: "all" },
  { label: "Fijo", value: "fixed" },
  { label: "Variable", value: "variable" },
];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .toLowerCase();

// Plan §15: "virtualizar listas y memorizar filas" — vive fuera de la
// pantalla para que su identidad no cambie entre renders (una definición
// inline se recrearía cada vez y anularía `React.memo`).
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
    const isTransfer = transaction.type === "transfer";
    const isIncome = transaction.type === "income";
    const isVoid = transaction.status === "void";

    const title = isTransfer
      ? "Transferencia"
      : transaction.payee?.trim() || categoryName || (isIncome ? "Ingreso" : "Gasto");

    // Anexo §8.4: "Origen → Destino" para transferencias, cuenta/categoría
    // para el resto.
    const subtitle = isTransfer
      ? `${sourceAccountName ?? "Cuenta"} → ${destinationAccountName ?? "Cuenta"}`
      : [accountName, categoryName].filter(Boolean).join(" · ") || "Sin cuenta";

    const amountTone = isVoid
      ? color.textMuted
      : isTransfer
      ? color.textPrimary
      : isIncome
      ? color.positive
      : color.negative;
    const amountPrefix = isTransfer ? "" : isIncome ? "+" : "-";
    const formattedAmount = `${amountPrefix}${formatMoney(transaction.amountMinor, transaction.currency)}`;
    // La fecha ya la da el encabezado de sección (agrupación por día, anexo
    // §8.4): la fila muestra la hora, que sí varía dentro de un mismo grupo.
    const timeLabel = new Intl.DateTimeFormat("es-CO", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    }).format(transaction.occurredAt);

    return (
      <Pressable
        onPress={() => onPress(transaction)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}, ${timeLabel}, ${formattedAmount}${
          isVoid ? ", anulada" : ""
        }`}
        style={({ pressed }) => [styles.row, pressed && styles.pressedOpacity]}
      >
        <View style={styles.rowIcon}>
          <MaterialIcons
            name={isTransfer ? "swap-horiz" : isIncome ? "arrow-upward" : "arrow-downward"}
            size={22}
            color={amountTone}
          />
        </View>
        {/* anexo §8.4: "sin truncar por cantidad de caracteres" — sin
            numberOfLines/ellipsizeMode en título ni subtítulo, a propósito. */}
        <View style={styles.rowBody}>
          <Typography.BodyLarge styles={{ color: color.textPrimary }}>{title}</Typography.BodyLarge>
          <Typography.Caption styles={{ color: color.textMuted }}>{subtitle}</Typography.Caption>
          <View style={styles.rowMeta}>
            <Typography.Caption styles={{ color: color.textMuted }}>{timeLabel}</Typography.Caption>
            {isVoid ? <StatusBadge label="Anulada" tone="negative" icon="block" /> : null}
          </View>
        </View>
        <Typography.BodyLarge styles={{ color: amountTone }}>{formattedAmount}</Typography.BodyLarge>
      </Pressable>
    );
  }
);
TransactionRow.displayName = "TransactionRow";

interface FilterSheetOption<T extends string> {
  label: string;
  value: T;
}

// Anexo §8.4 ("el filtro de categorías del Figma puede conservar el patrón
// de bottom sheet"): chip disparador + bottom sheet, aplicación inmediata al
// tocar una opción (un único modelo, nunca mezclado con "confirmar"),
// búsqueda solo por encima de doce opciones, sin popover flotante. Se
// reutiliza igual para periodo/cuenta/categoría/estado en vez de crear
// cuatro variantes — la única diferencia entre ellos es la lista de
// opciones.
const FilterSheetChip = <T extends string>({
  label,
  options,
  value,
  allValue,
  onChange,
  testID,
}: {
  label: string;
  options: FilterSheetOption<T>[];
  value: T;
  allValue: T;
  onChange: (value: T) => void;
  testID?: string;
}) => {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");

  const selectedOption = options.find((option) => option.value === value);
  const chipLabel =
    value === allValue || !selectedOption ? label : `${label}: ${selectedOption.label}`;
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
      <FilterChip
        label={chipLabel}
        selected={value !== allValue}
        onPress={() => setVisible(true)}
        onClear={value !== allValue ? () => onChange(allValue) : undefined}
        testID={testID}
      />
      <BottomSheet
        visible={visible}
        onClose={close}
        title={label}
        testID={testID ? `${testID}-sheet` : undefined}
      >
        {searchable ? (
          <View style={styles.sheetSearchRow}>
            <MaterialIcons name="search" size={20} color={color.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar..."
              placeholderTextColor={color.textMuted}
              style={styles.sheetSearchInput}
              accessibilityLabel={`Buscar ${label.toLowerCase()}`}
            />
          </View>
        ) : null}
        <FlatList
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
                style={({ pressed }) => [styles.sheetOption, pressed && styles.pressedOpacity]}
              >
                <Typography.BodyLarge
                  styles={{ flex: 1, color: isSelected ? color.brand : color.textPrimary }}
                >
                  {item.label}
                </Typography.BodyLarge>
                {isSelected ? (
                  <MaterialIcons name="check" size={20} color={color.brand} />
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            searchable && query.trim() !== "" ? (
              <Typography.BodyMedium styles={{ color: color.textMuted, padding: spacing[20] }}>
                {`No se encontraron resultados para "${query}".`}
              </Typography.BodyMedium>
            ) : null
          }
        />
      </BottomSheet>
    </>
  );
};

// S-05.6: lista v2 sobre `spaces/{spaceId}/transactions`. U-05.2: reescrita
// sobre tokens/primitivas (anexo §8.4) — segmentos de tipo, chips de
// filtro con bottom sheet, orden explícito y agrupación por fecha. Sigue
// registrada en el navigator pero fuera del flujo principal hasta el
// cutover completo (mismo criterio ADR-0010 que el resto de PR-05).
const TransactionsListV2 = () => {
  const navigation = Navigation();
  const route = useRoute<TransactionsListV2RouteProp>();
  const { activeSpace, activeSpaceId } = useActiveSpace();
  const timezone = activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const [searchText, setSearchText] = useState("");
  const [period, setPeriod] = useState<TransactionPeriodPreset>(route.params?.period ?? "all");
  const [reportMonth, setReportMonth] = useState(route.params?.reportMonth);
  const [accountId, setAccountId] = useState(ALL_VALUE);
  const [categoryId, setCategoryId] = useState(route.params?.categoryId ?? ALL_VALUE);
  const [type, setType] = useState<TransactionTypeFilter>(route.params?.type ?? "all");
  const [status, setStatus] = useState<TransactionStatusFilter>(route.params?.status ?? "all");
  const [costNature, setCostNature] = useState<CostNatureFilter>(
    route.params?.costNature ?? "all"
  );
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [refreshing, setRefreshing] = useState(false);
  const isFirstSpaceEffect = useRef(true);

  // Anexo §8.4 ("el filtro persiste solo dentro del espacio... correspondiente"):
  // sin esto, un accountId/categoryId elegido en un espacio seguiría activo
  // (y silenciosamente sin resultados) tras cambiar de espacio con
  // `SpaceSwitcher` sin desmontar esta pantalla.
  useEffect(() => {
    if (isFirstSpaceEffect.current) {
      isFirstSpaceEffect.current = false;
      return; // Primer montaje: los useState ya sembraron params o defaults; no los pisamos.
    }
    setSearchText("");
    setReportMonth(undefined);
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
    { accountId: accountId || undefined, categoryId: categoryId || undefined, period, order, ...(reportMonth ? { budgetMonth: reportMonth } : {}) },
    PAGE_SIZE
  );

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);

  const accountNameById = useMemo(
    () => Object.fromEntries(accounts.map((account) => [account.id, account.name])),
    [accounts]
  );
  const categoryNameById = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories]
  );

  const accountFilterOptions = useMemo(
    () => [
      { label: "Todas las cuentas", value: ALL_VALUE },
      ...accounts.map((account) => ({
        label: account.archivedAt ? `${account.name} (archivada)` : account.name,
        value: account.id,
      })),
    ],
    [accounts]
  );
  const categoryFilterOptions = useMemo(
    () => [
      { label: "Todas las categorías", value: ALL_VALUE },
      ...categories.map((category) => ({
        label: category.archivedAt ? `${category.name} (archivada)` : category.name,
        value: category.id,
      })),
    ],
    [categories]
  );

  const allLoadedTransactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [transactionsQuery.data]
  );
  // Único recorrido (plan §15): tipo, estado y búsqueda se resuelven client
  // side sobre lo ya descargado (mismo criterio que S-05.6 fijó para la
  // búsqueda) — cuenta/categoría/periodo siguen siendo server-side reales.
  // Combinar tipo/estado con un filtro server-side puede devolver una
  // página llena con pocas filas visibles; documentado como límite
  // conocido, no resuelto aquí (mismo tipo de recorte que S-05.6 ya dejó
  // escrito para "filtrar por cuenta no trae transferencias").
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
    ]
  );
  const sections = useMemo(
    () => groupTransactionsByDate(visibleTransactions, timezone),
    [visibleTransactions, timezone]
  );

  // Anexo §8.4: "abrir el menú de una fila no activa el detalle de la fila"
  // implica que tocar la fila SÍ abre el detalle — no hay menú por fila en
  // esta pantalla, así que no hay conflicto que resolver.
  const handleOpenDetail = useCallback(
    (transaction: FinanceTransaction) => {
      navigation.navigate("TransactionDetailV2", {
        transaction: serializeFinanceTransaction(transaction),
      });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<FinanceTransaction, TransactionListSection>) => (
      <TransactionRow
        transaction={item}
        accountName={item.accountId ? accountNameById[item.accountId] : undefined}
        categoryName={item.categoryId ? categoryNameById[item.categoryId] : undefined}
        sourceAccountName={
          item.sourceAccountId ? accountNameById[item.sourceAccountId] : undefined
        }
        destinationAccountName={
          item.destinationAccountId ? accountNameById[item.destinationAccountId] : undefined
        }
        timezone={timezone}
        onPress={handleOpenDetail}
      />
    ),
    [accountNameById, categoryNameById, timezone, handleOpenDetail]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: TransactionListSection }) => (
      <Typography.LabelMedium styles={styles.sectionHeader}>{section.label}</Typography.LabelMedium>
    ),
    []
  );

  const handleEndReached = useCallback(() => {
    if (transactionsQuery.hasNextPage && !transactionsQuery.isFetchingNextPage) {
      transactionsQuery.fetchNextPage();
    }
  }, [transactionsQuery]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await transactionsQuery.refetch();
    setRefreshing(false);
  }, [transactionsQuery]);

  const loadError = accountsQuery.error ?? categoriesQuery.error ?? transactionsQuery.error;
  const hasNoData = allLoadedTransactions.length === 0;
  const isInitialLoading =
    (accountsQuery.isLoading || categoriesQuery.isLoading || transactionsQuery.isLoading) &&
    hasNoData &&
    !loadError;
  const { offline, message } = loadError
    ? classifyLoadError(loadError)
    : { offline: false, message: "" };
  const hasBlockingError = !!loadError && !offline && hasNoData;

  const hasActiveFilter =
    !!searchText.trim() ||
    !!accountId ||
    !!categoryId ||
    period !== "all" ||
    type !== "all" ||
    status !== "all" ||
    costNature !== "all";
  // Anexo §8.4: "mostrar contador de filtros activos" + acción "Limpiar".
  // No incluye la búsqueda de texto: tiene su propio campo y se limpia por
  // su cuenta, igual que el resto de la app separa buscar de filtrar.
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

  const toggleOrder = () => setOrder((current) => (current === "desc" ? "asc" : "desc"));

  const listHeader = (
    <View style={styles.filters}>
      <TextField
        label="Buscar"
        placeholder="Comercio, nota, cuenta o categoría"
        value={searchText}
        onChangeText={setSearchText}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {TYPE_SEGMENT_OPTIONS.map((option) => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={type === option.value}
            onPress={() => setType(option.value)}
            testID={`filter-chip-type-${option.value}`}
          />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <FilterSheetChip
          label="Periodo"
          options={TRANSACTION_PERIOD_OPTIONS}
          value={period}
          allValue="all"
          onChange={(next) => { setReportMonth(undefined); setPeriod(next); }}
          testID="filter-chip-period"
        />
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
        <FilterChip
          label={order === "desc" ? "Más recientes" : "Más antiguas"}
          selected={false}
          onPress={toggleOrder}
          testID="filter-chip-order"
        />
        {activeFilterCount > 0 ? (
          <Pressable
            onPress={clearFilters}
            accessibilityRole="button"
            accessibilityLabel={`Limpiar ${activeFilterCount} filtros activos`}
            style={styles.clearButton}
          >
            <Typography.LabelMedium styles={{ color: color.brand }}>
              Limpiar ({activeFilterCount})
            </Typography.LabelMedium>
          </Pressable>
        ) : null}
      </ScrollView>

      {offline && <OfflineBanner />}
    </View>
  );

  return (
    <>
      <ScreenScaffold>
        <AppTopBar title="Movimientos" activeSpaceSlot={<SpaceSwitcher />} />
        {hasBlockingError ? (
          <ErrorState
            message={message}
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
                <Skeleton width={40} height={40} borderRadius={20} />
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
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <EmptyState
                  icon="announcement"
                  title={hasActiveFilter ? "Sin resultados" : "Aún no tienes movimientos."}
                  description={
                    hasActiveFilter
                      ? "Ningún movimiento coincide con la búsqueda o los filtros."
                      : "Registra un ingreso, gasto o transferencia."
                  }
                />
              </View>
            }
            ListFooterComponent={
              transactionsQuery.isFetchingNextPage ? (
                <View style={{ paddingVertical: spacing[16] }}>
                  <Skeleton width="100%" height={14} />
                </View>
              ) : null
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[color.brand]}
                progressBackgroundColor={color.surface}
              />
            }
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.4}
            initialNumToRender={15}
            maxToRenderPerBatch={15}
            windowSize={10}
            removeClippedSubviews
            contentContainerStyle={styles.content}
          />
        )}
      </ScreenScaffold>
      <SpeedFabView />
    </>
  );
};

export default TransactionsListV2;

const styles = StyleSheet.create({
  content: {
    paddingBottom: FAB_CLEARANCE,
  },
  filters: {
    gap: spacing[16],
    paddingBottom: spacing[16],
  },
  chipRow: {
    flexDirection: "row",
    gap: spacing[8],
    alignItems: "center",
  },
  clearButton: {
    paddingHorizontal: spacing[8],
    minHeight: 36,
    justifyContent: "center",
  },
  sectionHeader: {
    color: color.textMuted,
    backgroundColor: color.canvas,
    paddingTop: spacing[16],
    paddingBottom: spacing[8],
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
    paddingVertical: spacing[12],
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
  },
  rowBody: {
    flex: 1,
    gap: spacing[4],
  },
  rowMeta: {
    flexDirection: "row",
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
    borderColor: color.border,
  },
  sheetSearchInput: {
    flex: 1,
    color: color.textPrimary,
    fontFamily: "Sora_Regular",
    fontSize: 15,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: spacing[20],
    gap: spacing[8],
  },
});
