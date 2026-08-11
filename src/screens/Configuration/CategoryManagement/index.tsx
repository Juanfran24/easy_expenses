import { FlexBetween } from "@/src/components/FlexBox/FlexBetween";
import { FlexBox } from "@/src/components/FlexBox";
import Typography from "@/src/components/Typography";
import TransactionTabs from "@/src/components/TransactionTabs";
import colors from "@/src/constants/colors";
import { Category } from "@/src/models/Category";
import { updateCategory } from "@/src/services/categories";
import {
  Navigation,
  isCategoryArchived,
  isCategoryInUse,
  isDefaultCategory,
} from "@/src/utils";
import { MaterialIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useStore } from "@/src/store";

const CATEGORY_TABS = [
  { id: "Ingreso", title: "Ingresos" },
  { id: "Gasto", title: "Gastos" },
];

type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];

const CategoryManagement = () => {
  const navigation = Navigation();
  const [selectedTabId, setSelectedTabId] = useState<"Ingreso" | "Gasto">(
    "Ingreso"
  );
  const categories = useStore((state) => state.categories);
  const transactions = useStore((state) => state.transactions);
  const payments = useStore((state) => state.payments);

  const categoriesForTab = categories
    .filter((category) => category.type === selectedTabId)
    .sort((a, b) => a.name.localeCompare(b.name));

  const handleArchiveToggle = (category: Category) => {
    const archiving = !isCategoryArchived(category);
    Alert.alert(
      archiving ? "Archivar categoría" : "Restaurar categoría",
      archiving
        ? `"${category.name}" dejará de estar disponible para nuevos movimientos. El historial que ya la usa no se modifica.`
        : `"${category.name}" volverá a estar disponible para nuevos movimientos.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: archiving ? "Archivar" : "Restaurar",
          onPress: async () => {
            try {
              const updated = await updateCategory(category.id!, {
                archivedAt: archiving ? new Date() : null,
              });
              const store = useStore.getState();
              store.setCategories(
                store.categories.map((cat) =>
                  cat.id === category.id ? { ...cat, ...updated } : cat
                )
              );
            } catch (error) {
              console.error("Error al archivar la categoría:", error);
              Alert.alert("Error", "No se pudo actualizar la categoría");
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <TransactionTabs
        tabs={CATEGORY_TABS}
        selectedTabId={selectedTabId}
        onTabChange={(tabId) => setSelectedTabId(tabId as "Ingreso" | "Gasto")}
      />
      <FlexBox style={{ padding: 16, gap: 12 }}>
        {categoriesForTab.map((category) => {
          const archived = isCategoryArchived(category);
          const isDefault = isDefaultCategory(category);
          const inUse = isCategoryInUse(category.id ?? "", transactions, payments);

          return (
            <TouchableOpacity
              key={category.id}
              disabled={isDefault}
              onPress={() =>
                navigation.navigate("CreateCategory", {
                  category: {
                    id: category.id!,
                    name: category.name,
                    type: category.type,
                    icon: category.icon,
                    color: category.color,
                  },
                })
              }
              style={styles.row}
            >
              <FlexBetween>
                <FlexBox style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                  <View
                    style={[styles.iconCircle, { backgroundColor: category.color }]}
                  >
                    <MaterialIcons
                      name={category.icon as MaterialIconName}
                      size={20}
                      color={colors.textsAndIcons.onColor}
                    />
                  </View>
                  <FlexBox style={{ flex: 1, gap: 4 }}>
                    <Typography.H6.Regular
                      styles={archived ? { color: colors.textsAndIcons.dark } : undefined}
                    >
                      {category.name}
                    </Typography.H6.Regular>
                    <FlexBox style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                      {isDefault && <Badge label="Predeterminada" />}
                      {archived && <Badge label="Archivada" color={colors.complements.yellow} />}
                      {inUse && <Badge label="En uso" />}
                    </FlexBox>
                  </FlexBox>
                </FlexBox>
                {!isDefault && (
                  <TouchableOpacity
                    onPress={() => handleArchiveToggle(category)}
                    style={styles.archiveButton}
                    accessibilityRole="button"
                    accessibilityLabel={
                      archived ? "Restaurar categoría" : "Archivar categoría"
                    }
                  >
                    <MaterialIcons
                      name={archived ? "unarchive" : "archive"}
                      size={22}
                      color={colors.textsAndIcons.dark}
                    />
                  </TouchableOpacity>
                )}
              </FlexBetween>
            </TouchableOpacity>
          );
        })}
      </FlexBox>
      <View style={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        <TouchableOpacity
          onPress={() => navigation.navigate("CreateCategory", {})}
          style={styles.newCategoryButton}
        >
          <MaterialIcons name="add" size={20} color={colors.primary.main} />
          <Typography.H6.SemiBold styles={{ color: colors.primary.main }}>
            Nueva categoría
          </Typography.H6.SemiBold>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

export default CategoryManagement;

const Badge = ({ label, color }: { label: string; color?: string }) => (
  <View style={[styles.badge, color ? { borderColor: color } : null]}>
    <Typography.P4.Regular styles={{ color: color ?? colors.textsAndIcons.dark }}>
      {label}
    </Typography.P4.Regular>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
  },
  row: {
    backgroundColor: colors.backgrounds.medium,
    borderRadius: 10,
    padding: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  archiveButton: {
    padding: 8,
  },
  badge: {
    borderWidth: 1,
    borderColor: colors.borders.dark,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newCategoryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.primary.main,
    borderRadius: 8,
    paddingVertical: 14,
  },
});
