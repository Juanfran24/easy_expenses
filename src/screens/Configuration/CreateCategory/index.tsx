import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AppButton } from "@/src/components/AppButton";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { ErrorState } from "@/src/components/ErrorState";
import { FilterChip } from "@/src/components/FilterChip";
import { PlanFormGroup } from "@/src/components/PlanningForm";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import Skeleton from "@/src/components/Skeleton";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { useSaveSpaceCategory } from "@/src/features/categories/hooks/useSaveSpaceCategory";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { useActiveSpace } from "@/src/features/spaces";
import type { SpaceCategory, SpaceCategoryType } from "@/src/models/SpaceCategory";
import type { RootStackParamList } from "@/src/navigation";
import { appearanceSwatches } from "@/src/shared/theme/appearanceSwatches";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { classifyLoadError, Navigation } from "@/src/utils";

const ICONS = {
  category: "General", home: "Hogar", work: "Trabajo", restaurant: "Comida", school: "Educación",
  "trending-up": "Crecimiento", "card-giftcard": "Regalos", "attach-money": "Dinero",
  "directions-car": "Transporte", "electric-bolt": "Servicios", movie: "Ocio", "medical-services": "Salud",
  "shopping-cart": "Supermercado", "local-cafe": "Café", "local-gas-station": "Combustible",
  pets: "Mascotas", "fitness-center": "Deporte", flight: "Viajes",
  "phone-android": "Telefonía", checkroom: "Ropa", construction: "Mantenimiento",
  savings: "Ahorro", payments: "Cobros", computer: "Tecnología",
  "directions-bus": "Bus", "shopping-bag": "Compras", chair: "Muebles", "two-wheeler": "Moto",
  "local-parking": "Parqueadero", "content-cut": "Belleza", "child-care": "Hijos", "volunteer-activism": "Donaciones",
  "local-bar": "Licor", "smoking-rooms": "Cigarrillos", casino: "Juegos y lotería", subscriptions: "Suscripciones",
  "credit-card": "Tarjeta de crédito", "health-and-safety": "Seguridad social", "account-balance": "Impuestos",
  badge: "Honorarios", storefront: "Ventas", "home-work": "Arriendos", undo: "Reembolsos",
} as const satisfies Partial<Record<React.ComponentProps<typeof MaterialIcons>["name"], string>>;
const TYPES = { expense: "Gasto", income: "Ingreso" } as const;
type Params = RootStackParamList["CreateCategory"];

export default function CreateCategory() {
  const { params } = useRoute<RouteProp<RootStackParamList, "CreateCategory">>();
  const navigation = Navigation();
  const query = useSpaceCategories();
  const { activeSpace, isLoading } = useActiveSpace();
  const existing = query.data?.find((item) => item.id === params.categoryId);
  const canWrite = activeSpace?.space.id === params.spaceId && activeSpace.role !== "viewer";
  const title = params.categoryId ? "Editar categoría" : "Crear categoría";

  if (canWrite && query.data && (!params.categoryId || existing)) {
    return <CategoryForm key={`${params.spaceId}:${params.categoryId ?? "new"}`} params={params} existing={existing} categories={query.data} />;
  }

  return (
    <ScreenScaffold horizontalPadding={spacing[16]} contentContainerStyle={styles.content} header={<ScreenBackHeader title={title} onBack={navigation.goBack} />}>
      {isLoading || (canWrite && query.isPending) ? <Skeleton width="100%" height={112} /> : (
        <ErrorState
          message={!canWrite ? "No puedes gestionar categorías en este espacio." : query.isError ? classifyLoadError(query.error).message : "No encontramos esta categoría."}
          onRetry={canWrite && query.isError ? () => { void query.refetch(); } : navigation.goBack}
          retryLabel={canWrite && query.isError ? "Reintentar" : "Volver"}
        />
      )}
    </ScreenScaffold>
  );
}

function CategoryForm({ params, existing, categories }: { params: Params; existing?: SpaceCategory; categories: SpaceCategory[] }) {
  const navigation = Navigation();
  const notifySuccess = useSuccessNotice();
  const save = useSaveSpaceCategory();
  const busy = useRef(false);
  const attempt = useRef<WriteAttempt>({});
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [type, setType] = useState<SpaceCategoryType>(existing?.type ?? params.type);
  const [name, setName] = useState(existing?.name ?? "");
  const [icon, setIcon] = useState(existing?.icon ?? "category");
  const [tint, setTint] = useState(existing?.color ?? appearanceSwatches[0][1]);
  const [nameError, setNameError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const title = existing ? "Editar categoría" : "Crear categoría";
  const discard = useDiscardChanges(navigation, [type, name, icon, tint]);

  async function submit() {
    if (busy.current) return;
    const trimmed = name.trim();
    if (!trimmed) return setNameError("Escribe un nombre para la categoría.");
    if (categories.some((item) => item.id !== (existing?.id ?? attempt.current.id) && item.type === type && item.name.trim().toLocaleLowerCase("es") === trimmed.toLocaleLowerCase("es"))) {
      return setNameError(`Ya existe una categoría de ${TYPES[type].toLowerCase()} con ese nombre.`);
    }
    busy.current = true;
    setSaveError(undefined);
    const details = { name: trimmed, icon, color: tint };
    try {
      await save.mutateAsync(existing
        ? { spaceId: params.spaceId, kind: "update", categoryId: existing.id, change: { kind: "edit", details } }
        : { spaceId: params.spaceId, kind: "create", input: { ...details, type, attempt: attempt.current } });
      discard.markSaved();
      if (useStore.getState().activeSpaceId === params.spaceId && navigation.isFocused()) {
        notifySuccess(existing ? "Categoría actualizada" : "Categoría creada");
        discard.leaveAfterSave(() => {
          if (useStore.getState().activeSpaceId === params.spaceId && navigation.isFocused()) navigation.goBack();
        });
      }
    } catch (error) {
      const pending = error instanceof UnconfirmedWriteError;
      if (pending) setUnconfirmed(true);
      setSaveError(pending ? error.message : "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      busy.current = false;
    }
  }

  return (
    <ScreenScaffold
      scroll
      horizontalPadding={spacing[16]}
      contentContainerStyle={styles.content}
      header={<ScreenBackHeader title={title} onBack={navigation.goBack} />}
      footer={
        <View style={styles.footer}>
          {saveError ? <Typography.Caption accessibilityLiveRegion="polite" styles={styles.error}>{saveError}</Typography.Caption> : null}
          <AppButton title={existing ? "Guardar cambios" : "Crear categoría"} loading={save.isPending} onPress={submit} />
        </View>
      }
    >
      {discard.dialog}
      <View style={styles.preview}>
        <View style={styles.emblem}>
          <MaterialIcons name={icon as React.ComponentProps<typeof MaterialIcons>["name"]} color={tint} size={28} importantForAccessibility="no" />
        </View>
        <View style={styles.previewCopy}>
          <Typography.Caption styles={styles.muted}>{TYPES[type]} · Vista previa</Typography.Caption>
          <Typography.TitleSmall>{name.trim() || "Tu categoría"}</Typography.TitleSmall>
        </View>
      </View>
      <PlanFormGroup title="Información">
        {/* El tipo no se puede cambiar en una categoría que quizá ya exista. */}
        {!existing && !params.lockType && !unconfirmed ? (
          <View style={styles.options}>
            {(Object.keys(TYPES) as SpaceCategoryType[]).map((item) => (
              <FilterChip key={item} appearance="subtle" label={TYPES[item]} selected={item === type} onPress={() => { setType(item); setNameError(undefined); }} />
            ))}
          </View>
        ) : null}
        <TextField label="Nombre" placeholder={type === "expense" ? "Ej. Supermercado" : "Ej. Salario"} value={name} onChangeText={(value) => { setName(value); setNameError(undefined); }} maxLength={40} errorText={nameError} />
      </PlanFormGroup>
      <PlanFormGroup title="Ícono y color">
        <Typography.LabelMedium>Ícono</Typography.LabelMedium>
        <View style={styles.options}>
          {(Object.keys(ICONS) as (keyof typeof ICONS)[]).map((item) => (
            <Pressable key={item} accessibilityRole="radio" accessibilityLabel={ICONS[item]} accessibilityState={{ checked: icon === item }} onPress={() => setIcon(item)} style={({ pressed }) => [styles.option, icon === item && styles.selected, pressed && styles.pressed]}>
              <MaterialIcons name={item} color={icon === item ? color.brand : color.textSecondary} size={22} importantForAccessibility="no" />
            </Pressable>
          ))}
        </View>
        <Typography.LabelMedium>Color</Typography.LabelMedium>
        <View style={styles.options}>
          {appearanceSwatches.map(([label, value]) => (
            <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: tint === value }} onPress={() => setTint(value)} style={({ pressed }) => [styles.option, tint === value && styles.selected, pressed && styles.pressed]}>
              <View style={[styles.swatch, { backgroundColor: value }]}>
                {tint === value ? <MaterialIcons name="check" size={16} color={color.onBrand} importantForAccessibility="no" /> : null}
              </View>
            </Pressable>
          ))}
        </View>
      </PlanFormGroup>
    </ScreenScaffold>
  );
}

const styles = StyleSheet.create({
  content: { width: "100%", maxWidth: 620, alignSelf: "center", gap: 20, paddingVertical: 16 },
  footer: { width: "100%", maxWidth: 572, alignSelf: "center", gap: 8 },
  preview: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: color.borderSubtle, backgroundColor: color.surface },
  emblem: { width: 56, height: 56, borderRadius: 16, backgroundColor: color.surfaceElevated, alignItems: "center", justifyContent: "center" },
  previewCopy: { flex: 1, gap: 4 },
  muted: { color: color.textSecondary },
  error: { color: color.negative },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { width: 48, height: 48, borderWidth: 1, borderColor: color.border, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  selected: { borderColor: color.brand, backgroundColor: color.surfaceElevated },
  swatch: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.65 },
});
