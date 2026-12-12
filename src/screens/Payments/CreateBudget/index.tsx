import React, { useMemo, useState } from "react";
import { Alert } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { OptionalFields, PlanFormGroup, PlanningForm } from "@/src/components/PlanningForm";
import Typography from "@/src/components/Typography";
import { darkTheme } from "@/src/shared/theme/semantic";
import { SelectField } from "@/src/components/SelectField";
import { isSafeAmountMinor } from "@/src/domain/money";
import { useCreateBudget, useUpdateBudget } from "@/src/features/budgets";
import { selectableSpaceCategories } from "@/src/features/categories/spaceCategoryHelpers";
import { useSpaceCategories } from "@/src/features/categories/hooks/useSpaceCategories";
import { buildPeriodOptions } from "@/src/features/period";
import type { UserSpace } from "@/src/features/spaces";
import { BudgetScope, deserializeBudget } from "@/src/models/Budget";
import { RootStackParamList } from "@/src/navigation";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";
import { canWritePlan, usePlanRouteSpace, usePlanWriteGuard } from "../planAccess";

type CreateBudgetRouteProp = RouteProp<RootStackParamList, "CreateBudget">;

const CreateBudget = () => {
  const activeSpace = usePlanRouteSpace();
  const navigation = Navigation();
  if (activeSpace && canWritePlan(activeSpace.role)) return <BudgetEditor activeSpace={activeSpace} />;

  return (
    <PlanningForm title="Presupuestos" description={activeSpace ? "No puedes editar presupuestos en este espacio." : "Vuelve a abrir esta pantalla desde el espacio activo."} onBack={() => navigation.goBack()}>
      {null}
    </PlanningForm>
  );
};

const BudgetEditor = ({ activeSpace }: { activeSpace: UserSpace }) => {
  const navigation = Navigation();
  const route = useRoute<CreateBudgetRouteProp>();
  const editingBudget = route.params?.budget ? deserializeBudget(route.params.budget) : null;
  const isEditing = !!editingBudget;

  const beginWrite = usePlanWriteGuard(activeSpace.space.id, canWritePlan(activeSpace.role));
  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const timezone =
    activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const categoriesQuery = useSpaceCategories();
  const categories = categoriesQuery.data ?? [];
  const expenseCategoryOptions = selectableSpaceCategories(
    categories,
    "expense",
    editingBudget?.categoryId ? [editingBudget.categoryId] : []
  ).map((category) => ({ label: category.name, value: category.id }));
  const periodOptions = useMemo(() => buildPeriodOptions(timezone), [timezone]);

  const [periodKey, setPeriodKey] = useState(() => {
    if (editingBudget) return editingBudget.periodKey;
    const month = route.params?.initialMonth;
    if (month?.spaceId === activeSpace.space.id && periodOptions.some(({ value }) => value === month.periodKey)) return month.periodKey;
    return useStore.getState().periodKey ?? periodOptions[2]?.value ?? "";
  });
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
  const discard = useDiscardChanges(navigation, [periodKey, scope, categoryId, limitMinor, repeatsMonthly]);
  const notifySuccess = useSuccessNotice();

  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const isMutating = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async () => {
    const stillAllowed = beginWrite();
    if (!stillAllowed) return;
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
      discard.markSaved();
      if (stillAllowed()) {
        notifySuccess(isEditing ? "Presupuesto actualizado" : "Presupuesto creado");
        discard.leaveAfterSave(() => { if (stillAllowed()) navigation.goBack(); });
      }
    } catch (error) {
      if (!stillAllowed()) return;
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
    <PlanningForm
      title={isEditing ? "Editar presupuesto" : "Nuevo presupuesto"}
      onBack={() => navigation.goBack()}
      description="Define cuánto quieres gastar en un mes, sin mover dinero entre cuentas."
      amountError={limitError}
      amount={
        <AmountField
          label="Límite"
          appearance="hero"
          amountMinor={limitMinor}
          currency={currency}
          onChangeAmount={(amount) => { setLimitMinor(amount); setLimitError(undefined); }}
          error={!!limitError}
          errorText={limitError}
        />
      }
      submit={<AppButton title={isEditing ? "Guardar cambios" : "Crear presupuesto"} onPress={handleSubmit} loading={isMutating} />}
    >
      {discard.dialog}
      <PlanFormGroup title="Mes y alcance">
        <SelectField
          label="Periodo"
          value={periodKey}
          options={isEditing ? [{ label: periodOptions.find((option) => option.value === periodKey)?.label ?? periodKey, value: periodKey }] : periodOptions}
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
            footerAction={!isEditing && !isMutating && categoriesQuery.isSuccess ? {
              label: "Crear categoría",
              onPress: () => { if (beginWrite()) navigation.navigate("CreateCategory", { spaceId: activeSpace.space.id, type: "expense", lockType: true }); },
            } : undefined}
          />
        ) : null}
      </PlanFormGroup>
      <OptionalFields title="Preferencias" hint={repeatsMonthly ? "Repetición mensual marcada" : "Repetición mensual"} initiallyOpen={repeatsMonthly}>
        <AppSwitch
          label="Repetir mensualmente"
          value={repeatsMonthly}
          onValueChange={setRepeatsMonthly}
        />
        <Typography.Caption styles={{ color: darkTheme.colors.textMuted }}>Esta preferencia no crea presupuestos futuros automáticamente.</Typography.Caption>
      </OptionalFields>
    </PlanningForm>
  );
};

export default CreateBudget;
