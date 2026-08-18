import React, { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import AppTopBar from "@/src/components/AppTopBar";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { SelectField } from "@/src/components/SelectField";
import { isSafeAmountMinor } from "@/src/domain/money";
import { useCreateBudget, useUpdateBudget } from "@/src/features/budgets";
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildPeriodOptions } from "@/src/features/period";
import { useActiveSpace } from "@/src/features/spaces";
import { BudgetScope, deserializeBudget } from "@/src/models/Budget";
import { RootStackParamList } from "@/src/navigation";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";

type CreateBudgetRouteProp = RouteProp<RootStackParamList, "CreateBudget">;

const CreateBudget = () => {
  const navigation = Navigation();
  const route = useRoute<CreateBudgetRouteProp>();
  const editingBudget = route.params?.budget ? deserializeBudget(route.params.budget) : null;
  const isEditing = !!editingBudget;

  const { activeSpace } = useActiveSpace();
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const timezone =
    activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data: categories = [] } = useSpaceCategories();
  const expenseCategoryOptions = selectableSpaceCategories(
    categories,
    "expense",
    editingBudget?.categoryId ? [editingBudget.categoryId] : []
  ).map((category) => ({ label: category.name, value: category.id }));
  const periodOptions = useMemo(() => buildPeriodOptions(timezone), [timezone]);

  const [periodKey, setPeriodKey] = useState(
    editingBudget?.periodKey ?? useStore.getState().periodKey ?? periodOptions[2]?.value ?? ""
  );
  const [scope, setScope] = useState<BudgetScope>(editingBudget?.scope ?? "total");
  const [categoryId, setCategoryId] = useState<string | null>(
    editingBudget?.categoryId ?? null
  );
  const [limitMinor, setLimitMinor] = useState<number | null>(
    editingBudget?.limitMinor ?? null
  );
  // Hoy `repeatsMonthly` es solo un campo de datos: activarlo no materializa
  // presupuestos futuros automáticamente. Ese mecanismo aún no existe.
  const [repeatsMonthly, setRepeatsMonthly] = useState(
    editingBudget?.repeatsMonthly ?? false
  );
  const [limitError, setLimitError] = useState<string | undefined>();

  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const isMutating = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async () => {
    if (limitMinor === null || !isSafeAmountMinor(limitMinor)) {
      setLimitError("El límite debe ser un valor mayor que cero.");
      return;
    }
    setLimitError(undefined);
    if (scope === "category" && !categoryId) {
      Alert.alert("Error", "Selecciona una categoría.");
      return;
    }

    try {
      if (isEditing && editingBudget) {
        await updateMutation.mutateAsync({
          budgetId: editingBudget.id,
          patch: { limitMinor, repeatsMonthly },
        });
      } else {
        await createMutation.mutateAsync({
          periodKey,
          scope,
          categoryId: scope === "category" ? categoryId ?? undefined : undefined,
          limitMinor,
          currency,
          repeatsMonthly,
        });
      }
      navigation.goBack();
    } catch (error) {
      console.error("Error al guardar el presupuesto:", error);
      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "No se pudo guardar el presupuesto. Inténtalo de nuevo."
      );
    }
  };

  return (
    <ScreenScaffold scroll>
      <AppTopBar
        title={isEditing ? "Editar presupuesto" : "Nuevo presupuesto"}
        onBack={() => navigation.goBack()}
      />
      <View style={{ marginTop: spacing[16], marginBottom: spacing[32], gap: formFieldGap }}>
        <SelectField
          label="Periodo"
          value={periodKey}
          options={isEditing ? [{ label: periodKey, value: periodKey }] : periodOptions}
          onChange={setPeriodKey}
          disabled={isEditing}
        />
        <SelectField
          label="Alcance"
          value={scope}
          options={[
            { label: "Total", value: "total" },
            { label: "Categoría", value: "category" },
          ]}
          onChange={(value) => {
            setScope(value as BudgetScope);
            if (value === "total") setCategoryId(null);
          }}
          disabled={isEditing}
        />
        {scope === "category" ? (
          <SelectField
            label="Categoría"
            value={categoryId}
            options={expenseCategoryOptions}
            onChange={setCategoryId}
            disabled={isEditing}
          />
        ) : null}
        <AmountField
          label="Límite"
          amountMinor={limitMinor}
          currency={currency}
          onChangeAmount={setLimitMinor}
          error={!!limitError}
          errorText={limitError}
        />
        <AppSwitch
          label="Repetir mensualmente"
          value={repeatsMonthly}
          onValueChange={setRepeatsMonthly}
        />
      </View>
      <View style={{ marginBottom: spacing[32] }}>
        <AppButton
          title={isEditing ? "Guardar cambios" : "Crear presupuesto"}
          onPress={handleSubmit}
          loading={isMutating}
        />
      </View>
    </ScreenScaffold>
  );
};

export default CreateBudget;
