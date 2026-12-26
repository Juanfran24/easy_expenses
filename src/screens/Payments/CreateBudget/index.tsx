import React, { useMemo, useRef, useState } from "react";
import { AppDialog } from "@/src/components/AppDialog";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { PlanFormGroup, PlanningForm } from "@/src/components/PlanningForm";
import { SelectField } from "@/src/components/SelectField";
import { CategoryField } from "@/src/features/categories/CategoryField";
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { isSafeAmountMinor } from "@/src/domain/money";
import { useCreateBudget, useUpdateBudget } from "@/src/features/budgets";
import { buildPeriodOptions } from "@/src/features/period";
import type { UserSpace } from "@/src/features/spaces";
import { BudgetScope, deserializeBudget } from "@/src/models/Budget";
import { RootStackParamList } from "@/src/navigation";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";
import { monthName } from "@/src/utils/dateFormat";
import { canWritePlan, usePlanRouteSpace, usePlanWriteGuard } from "../planAccess";

type CreateBudgetRouteProp = RouteProp<RootStackParamList, "CreateBudget">;

/** «Agosto de 2026», for a month that is no longer among the options. */
const monthLabel = (periodKey: string) => {
  const name = monthName(periodKey);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${periodKey.slice(0, 4)}`;
};

const CreateBudget = () => {
  const activeSpace = usePlanRouteSpace();
  const navigation = Navigation();
  if (activeSpace && canWritePlan(activeSpace.role)) return <BudgetEditor activeSpace={activeSpace} />;

  return (
    <PlanningForm title="Presupuestos" description={activeSpace ? "No puedes editar presupuestos en este espacio." : "Cambiaste de espacio. Vuelve a Plan y ábrela de nuevo."} onBack={() => navigation.goBack()}>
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
  const [limitError, setLimitError] = useState<string | undefined>();
  const discard = useDiscardChanges(navigation, [periodKey, scope, categoryId, limitMinor]);
  const notifySuccess = useSuccessNotice();

  const attempt = useRef<WriteAttempt>({});
  // El mes y el alcance deciden el documento: cambiarlos al reintentar crearía otro presupuesto.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const lockTarget = isEditing || unconfirmed;
  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const isMutating = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async () => {
    const stillAllowed = beginWrite();
    if (!stillAllowed) return;
    if (limitMinor === null || !isSafeAmountMinor(limitMinor)) {
      setLimitError("Escribe un límite mayor que cero.");
      return;
    }
    setLimitError(undefined);
    if (scope === "category" && !categoryId) {
      AppDialog.alert("Revisa los datos", "Elige una categoría.");
      return;
    }

    try {
      if (isEditing && editingBudget) {
        await updateMutation.mutateAsync({
          budgetId: editingBudget.id,
          patch: { limitMinor },
        });
      } else {
        await createMutation.mutateAsync({
          periodKey,
          scope,
          categoryId: scope === "category" ? categoryId ?? undefined : undefined,
          limitMinor,
          currency,
          attempt: attempt.current,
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
      if (error instanceof UnconfirmedWriteError) {
        setUnconfirmed(true);
        AppDialog.alert("Cambio sin confirmar", error.message);
        return;
      }
      AppDialog.alert(
        "No se guardó el presupuesto",
        error instanceof Error && error.message.startsWith("Ya existe un presupuesto")
          ? "Ya tienes un presupuesto igual para ese mes. Edítalo en Presupuestos."
          : "Revisa tu conexión e inténtalo de nuevo."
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
      <PlanFormGroup title="Mes y qué incluye">
        <SelectField
          label="Mes"
          value={periodKey}
          options={isEditing ? [{ label: periodOptions.find((option) => option.value === periodKey)?.label ?? monthLabel(periodKey), value: periodKey }] : periodOptions}
          onChange={setPeriodKey}
          disabled={lockTarget}
        />
        <SelectField
          label="¿Qué quieres limitar?"
          value={scope}
          options={[
            { label: "Todos los gastos", value: "total" },
            { label: "Una categoría", value: "category" },
          ]}
          onChange={(value) => {
            setScope(value as BudgetScope);
            if (value === "total") setCategoryId(null);
          }}
          disabled={lockTarget}
        />
        {scope === "category" ? (
          <CategoryField
            type="expense"
            value={categoryId}
            onChange={setCategoryId}
            disabled={lockTarget || isMutating}
            onCreateNew={() => { if (beginWrite()) navigation.navigate("CreateCategory", { spaceId: activeSpace.space.id, type: "expense", lockType: true }); }}
          />
        ) : null}
      </PlanFormGroup>
    </PlanningForm>
  );
};

export default CreateBudget;
