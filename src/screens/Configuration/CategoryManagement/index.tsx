import React, { useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppButton } from "@/src/components/AppButton";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { FilterChip } from "@/src/components/FilterChip";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Skeleton from "@/src/components/Skeleton";
import Typography from "@/src/components/Typography";
import { useSaveSpaceCategory } from "@/src/features/categories/hooks/useSaveSpaceCategory";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import type { SpaceCategory, SpaceCategoryType } from "@/src/models/SpaceCategory";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";

export default function CategoryManagement() {
  const navigation = Navigation();
  const { activeSpace, isLoading, error, activeSpaceId } = useActiveSpace();
  if (activeSpace) return <CategoryDirectory key={activeSpace.space.id} spaceId={activeSpace.space.id} canWrite={activeSpace.role !== "viewer"} />;
  return (
    <ScreenScaffold horizontalPadding={spacing[16]} header={<ScreenBackHeader title="Categorías" onBack={navigation.goBack} />}>
      {isLoading && !error ? <Skeleton width="100%" height={96} /> : (
        <EmptyState icon="category" title="No hay un espacio disponible." description={activeSpaceId ? "Vuelve a Inicio e inténtalo de nuevo." : "Elige un espacio en Inicio."} />
      )}
    </ScreenScaffold>
  );
}

function CategoryDirectory({ spaceId, canWrite }: { spaceId: string; canWrite: boolean }) {
  const navigation = Navigation();
  const query = useSpaceCategories();
  const save = useSaveSpaceCategory();
  const busy = useRef(false);
  const [type, setType] = useState<SpaceCategoryType>("expense");
  const [showArchived, setShowArchived] = useState(false);
  const [target, setTarget] = useState<SpaceCategory>();
  const [message, setMessage] = useState<string>();
  const entries = (query.data ?? []).filter((item) => item.type === type && !!item.archivedAt === showArchived);
  const create = () => navigation.navigate("CreateCategory", { spaceId, type });

  async function archive() {
    if (!target || !canWrite || busy.current) return;
    busy.current = true;
    setMessage(undefined);
    try {
      await save.mutateAsync({ spaceId, kind: "update", categoryId: target.id, change: { kind: "archive", archived: !target.archivedAt } });
    } catch (error) {
      setMessage(error instanceof UnconfirmedWriteError ? error.message : "No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      busy.current = false;
      setTarget(undefined);
    }
  }

  return (
    <ScreenScaffold horizontalPadding={spacing[16]} header={<ScreenBackHeader title="Categorías" onBack={navigation.goBack} />} contentContainerStyle={styles.screen}
      footer={canWrite && !showArchived && query.data ? <AppButton title="Crear categoría" onPress={create} /> : undefined}
    >
      <Typography.BodyMedium styles={styles.muted}>Organiza los ingresos y gastos de este espacio.</Typography.BodyMedium>
      <View style={styles.filters}>
        <FilterChip appearance="subtle" label="Gastos" selected={type === "expense"} onPress={() => setType("expense")} />
        <FilterChip appearance="subtle" label="Ingresos" selected={type === "income"} onPress={() => setType("income")} />
        <FilterChip appearance="subtle" label="Archivadas" selected={showArchived} onPress={() => setShowArchived((value) => !value)} />
      </View>
      {message ? <Typography.Caption accessibilityLiveRegion="polite" styles={styles.error}>{message}</Typography.Caption> : null}
      {query.isPending ? <Skeleton width="100%" height={96} /> : query.isError && !query.data ? (
        <ErrorState message="No pudimos cargar las categorías. Inténtalo de nuevo." onRetry={() => { void query.refetch(); }} />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          data={entries}
          keyExtractor={(item) => item.id}
          refreshing={query.isRefetching}
          onRefresh={() => { void query.refetch(); }}
          ListEmptyComponent={<EmptyState icon="category" title={showArchived ? "No hay categorías archivadas." : type === "expense" ? "No hay categorías de gasto." : "No hay categorías de ingreso."} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.emblem}><MaterialIcons name={item.icon as React.ComponentProps<typeof MaterialIcons>["name"]} size={22} color={item.color} importantForAccessibility="no" /></View>
              <Typography.BodyMedium styles={styles.name}>{item.name}</Typography.BodyMedium>
              {canWrite ? (
                <>
                  <CategoryAction icon="edit" label={`Editar ${item.name}`} onPress={() => navigation.navigate("CreateCategory", { spaceId, type, categoryId: item.id })} />
                  <CategoryAction icon={item.archivedAt ? "unarchive" : "archive"} label={`${item.archivedAt ? "Restaurar" : "Archivar"} ${item.name}`} onPress={() => setTarget(item)} />
                </>
              ) : null}
            </View>
          )}
        />
      )}
      <ConfirmDialog
        visible={!!target}
        title={target?.archivedAt ? "Restaurar categoría" : "Archivar categoría"}
        confirmLabel={target?.archivedAt ? "Restaurar" : "Archivar"}
        message={target?.archivedAt ? `Podrás volver a elegir «${target.name}».` : `Ya no podrás elegir «${target?.name ?? ""}» en movimientos nuevos. Los anteriores no cambian.`}
        loading={save.isPending}
        onCancel={() => setTarget(undefined)}
        onConfirm={archive}
      />
    </ScreenScaffold>
  );
}

function CategoryAction({ icon, label, onPress }: { icon: "edit" | "archive" | "unarchive"; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <MaterialIcons name={icon} color={color.textSecondary} size={20} importantForAccessibility="no" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { width: "100%", maxWidth: 620, alignSelf: "center", gap: 12, paddingTop: 8 },
  muted: { color: color.textSecondary },
  error: { color: color.negative },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 68, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  emblem: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: color.surfaceElevated },
  name: { flex: 1, marginHorizontal: 8 },
  action: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.65 },
});
