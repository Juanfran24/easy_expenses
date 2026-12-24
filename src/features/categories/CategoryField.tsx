import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { ErrorState } from "@/src/components/ErrorState";
import { SelectField, type SelectFieldProps } from "@/src/components/SelectField";
import Typography from "@/src/components/Typography";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useSaveSpaceCategory } from "@/src/features/categories/hooks/useSaveSpaceCategory";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { normalizeCategoryName, suggestedCategoriesFor, type SuggestedCategory } from "@/src/features/categories/suggestedCategories";
import { useActiveSpace } from "@/src/features/spaces";
import type { SpaceCategory, SpaceCategoryType } from "@/src/models/SpaceCategory";
import { color } from "@/src/shared/theme/colors";
import { radius } from "@/src/shared/theme/radius";
import { darkTheme } from "@/src/shared/theme/semantic";
import { spacing } from "@/src/shared/theme/spacing";
import { palette } from "@/src/shared/theme/tokens";
import { classifyLoadError } from "@/src/utils";

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

interface CategoryFieldProps extends Pick<SelectFieldProps, "errorText" | "disabled" | "suggestion"> {
  label?: string;
  type: SpaceCategoryType;
  value: string | null;
  onChange: (categoryId: string) => void;
  /** Opens the form for a new category. The one created there is selected on return. */
  onCreateNew?: () => void;
}

export function CategoryField({ label = "Categoría", type, value, onChange, onCreateNew, ...field }: CategoryFieldProps) {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const query = useSpaceCategories();
  const categories = query.data;
  const own = selectableSpaceCategories(categories ?? [], type, value ? [value] : []);
  const selected = own.find((item) => item.id === value);
  const canCreate = !!categories && !!activeSpace && activeSpace.role !== "viewer";

  // Categories that existed when the user left to create one.
  const known = useRef<{ type: SpaceCategoryType; ids: Set<string> } | null>(null);
  const select = useRef(onChange);
  useEffect(() => { select.current = onChange; });
  useEffect(() => {
    const before = known.current;
    if (!before || before.type !== type) return;
    const created = categories?.find((item) => item.type === type && item.createdBy === user?.uid && !before.ids.has(item.id));
    if (!created) return;
    known.current = null;
    select.current(created.id);
  }, [categories, type, user?.uid]);

  return (
    <SelectField
      {...field}
      label={label}
      value={value}
      onChange={onChange}
      icon={selected?.icon as IconName | undefined}
      options={own.map((item) => ({ label: item.name, value: item.id }))}
      placeholder={query.isPending ? "Cargando categorías…" : "Elegir categoría"}
      renderSheet={(close) => (
        <CategorySheet
          own={own}
          loadError={categories ? undefined : query.error}
          onRetryLoad={() => { void query.refetch(); }}
          suggested={canCreate ? suggestedCategoriesFor(type, categories ?? []) : []}
          spaceId={activeSpace?.space.id}
          value={value}
          onSelect={(id) => { onChange(id); close(); }}
          onCreateNew={canCreate && onCreateNew ? () => {
            known.current = { type, ids: new Set(categories?.map((item) => item.id)) };
            Keyboard.dismiss();
            close();
            onCreateNew();
          } : undefined}
        />
      )}
    />
  );
}

function CategorySheet({ own, loadError, onRetryLoad, suggested, spaceId, value, onSelect, onCreateNew }: {
  own: SpaceCategory[]; loadError: unknown; onRetryLoad: () => void; suggested: SuggestedCategory[]; spaceId?: string; value: string | null;
  onSelect: (categoryId: string) => void; onCreateNew?: () => void;
}) {
  const save = useSaveSpaceCategory();
  const { fontScale } = useWindowDimensions();
  const width = fontScale > 1.6 ? "50%" as const : fontScale > 1.2 ? "33.33%" as const : "25%" as const;
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const needle = normalizeCategoryName(search);
  const matches = ({ name }: { name: string }) => normalizeCategoryName(name).includes(needle);
  const visibleOwn = own.filter(matches);
  const visibleSuggested = suggested.filter(matches);

  const add = async (input: SuggestedCategory) => {
    if (busy.current || !spaceId) return;
    busy.current = true;
    setAdding(input.name);
    setFailure(undefined);
    try {
      const { created } = await save.mutateAsync({ spaceId, kind: "create", input });
      // Closing the sheet meanwhile keeps the category, without choosing it.
      if (created && mounted.current) onSelect(created.id);
    } catch (error) {
      if (mounted.current) setFailure(error instanceof UnconfirmedWriteError ? error.message : "No se pudo agregar. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      busy.current = false;
      if (mounted.current) setAdding(undefined);
    }
  };

  const tile = (item: Pick<SpaceCategory, "name" | "icon">, options: { key: string; isOwn: boolean; selected?: boolean; onPress: () => void }) => (
    <Pressable
      key={options.key}
      accessibilityRole="button"
      accessibilityLabel={item.name}
      accessibilityHint={options.isOwn ? undefined : "La agrega a tus categorías y la elige"}
      accessibilityState={{ selected: !!options.selected, disabled: !!adding, busy: !options.isOwn && adding === item.name }}
      disabled={!!adding}
      onPress={options.onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]}
    >
      <View style={[styles.circle, options.isOwn && styles.ownCircle, options.selected && styles.selectedCircle]}>
        {!options.isOwn && adding === item.name
          ? <ActivityIndicator size="small" color={color.brand} />
          : <MaterialIcons name={item.icon as IconName} size={24} color={options.selected ? color.onBrand : options.isOwn ? color.brand : color.textPrimary} importantForAccessibility="no" />}
      </View>
      {/* A long word shrinks to fit instead of breaking in two. */}
      <Typography.Caption {...(item.name.trim().includes(" ") ? {} : { numberOfLines: 1, adjustsFontSizeToFit: true })} styles={styles.tileLabel}>{item.name}</Typography.Caption>
    </Pressable>
  );

  return (
    <>
      <View style={styles.search}>
        <MaterialIcons name="search" size={20} color={color.textMuted} importantForAccessibility="no" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar categoría"
          placeholderTextColor={color.textMuted}
          accessibilityLabel="Buscar categoría"
          style={styles.searchInput}
        />
      </View>
      {onCreateNew ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Crear categoría" disabled={!!adding} onPress={onCreateNew} style={({ pressed }) => [styles.create, pressed && styles.pressed]}>
          <MaterialIcons name="add" size={22} color={color.brand} importantForAccessibility="no" />
          <Typography.LabelLarge styles={styles.createLabel}>Crear categoría</Typography.LabelLarge>
        </Pressable>
      ) : null}
      {failure ? <Typography.Caption accessibilityLiveRegion="polite" styles={styles.error}>{failure}</Typography.Caption> : null}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {visibleOwn.length ? (
          <>
            <Typography.LabelMedium accessibilityRole="header" styles={styles.heading}>Tus categorías</Typography.LabelMedium>
            <View style={styles.grid}>
              {visibleOwn.map((item) => tile(item, { key: item.id, isOwn: true, selected: item.id === value, onPress: () => onSelect(item.id) }))}
            </View>
          </>
        ) : null}
        {visibleSuggested.length ? (
          <>
            <Typography.LabelMedium accessibilityRole="header" styles={styles.heading}>Sugeridas</Typography.LabelMedium>
            <View style={styles.grid}>
              {visibleSuggested.map((item) => tile(item, { key: item.name, isOwn: false, onPress: () => { void add(item); } }))}
            </View>
          </>
        ) : null}
        {loadError ? <ErrorState message={classifyLoadError(loadError).message} onRetry={onRetryLoad} /> : !visibleOwn.length && !visibleSuggested.length ? (
          <Typography.BodyMedium styles={styles.empty}>{needle ? `No encontramos «${search.trim()}».` : "Este espacio aún no tiene categorías."}</Typography.BodyMedium>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", gap: spacing[8], marginHorizontal: spacing[20], marginTop: spacing[8], paddingHorizontal: spacing[16], minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: color.border },
  searchInput: { flex: 1, color: color.textPrimary, fontFamily: "Figtree_Regular", fontSize: 16 },
  create: { flexDirection: "row", alignItems: "center", gap: spacing[8], minHeight: 48, paddingHorizontal: spacing[20], paddingVertical: spacing[8] },
  createLabel: { color: palette.mint400, flexShrink: 1 },
  error: { color: darkTheme.colors.dangerText, paddingHorizontal: spacing[20], paddingBottom: spacing[8] },
  scroll: { flexShrink: 1 },
  content: { paddingHorizontal: spacing[12], paddingBottom: spacing[16] },
  heading: { color: color.textSecondary, marginHorizontal: spacing[8], marginTop: spacing[8], marginBottom: spacing[8] },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing[12] },
  tile: { alignItems: "center", gap: spacing[4], paddingHorizontal: 3 },
  tileLabel: { color: color.textPrimary, textAlign: "center" },
  circle: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: color.border, alignItems: "center", justifyContent: "center" },
  ownCircle: { backgroundColor: color.brandStrong },
  selectedCircle: { backgroundColor: color.brand, borderColor: color.brand },
  empty: { color: color.textMuted, padding: spacing[8] },
  pressed: { opacity: 0.7 },
});
