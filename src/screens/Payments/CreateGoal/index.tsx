import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { DateTimeField } from "@/src/components/DateTimeField";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { OptionalFields, PlanFormGroup, PlanningForm } from "@/src/components/PlanningForm";
import { SelectField } from "@/src/components/SelectField";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { appearanceSwatches } from "@/src/shared/theme/appearanceSwatches";
import { darkTheme } from "@/src/shared/theme/semantic";
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import type { UserSpace } from "@/src/features/spaces";
import { useCreateGoal, useDeleteGoal, useSetGoalStatus, useUpdateGoal } from "@/src/features/goals";
import { deserializeSavingsGoal, GoalStatus } from "@/src/models/SavingsGoal";
import { RootStackParamList } from "@/src/navigation";
import { Navigation } from "@/src/utils";
import { canWritePlan, usePlanRouteSpace, usePlanWriteGuard } from "../planAccess";

type RouteProps = RouteProp<RootStackParamList, "CreateGoal">;
type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];
const ICONS = {
  savings: "Ahorro", flight: "Viaje", home: "Casa", "directions-car": "Carro", school: "Estudio",
  "medical-services": "Salud", redeem: "Regalo", "beach-access": "Vacaciones", laptop: "Tecnología", category: "Otro",
  "health-and-safety": "Fondo de emergencia", construction: "Remodelación", weekend: "Muebles",
  "directions-bike": "Bicicleta", pets: "Mascotas", "fitness-center": "Deporte",
  "photo-camera": "Fotografía", "music-note": "Música", "sports-esports": "Videojuegos",
  "child-care": "Familia", "celebration": "Celebración", storefront: "Emprendimiento",
} satisfies Partial<Record<MaterialIconName, string>>;
const { colors } = darkTheme;
const NONE_ACCOUNT = "__none__";

// El mensaje original puede venir en inglés o con identificadores internos.
const showError = (error: unknown, title: string) => {
  console.error(`${title}:`, error);
  if (error instanceof UnconfirmedWriteError) return AppDialog.alert("Cambio sin confirmar", error.message);
  AppDialog.alert(title, "Revisa tu conexión e inténtalo de nuevo.");
};

const CreateGoal = () => {
  const activeSpace = usePlanRouteSpace();
  const navigation = Navigation();
  if (activeSpace && canWritePlan(activeSpace.role)) return <GoalEditor activeSpace={activeSpace} />;

  return (
    <PlanningForm title="Metas de ahorro" description={activeSpace ? "No puedes editar metas en este espacio." : "Cambiaste de espacio. Vuelve a Plan y ábrela de nuevo."} onBack={() => navigation.goBack()}>
      {null}
    </PlanningForm>
  );
};

const GoalEditor = ({ activeSpace }: { activeSpace: UserSpace }) => {
  const navigation = Navigation(); const route = useRoute<RouteProps>(); const editingGoal = route.params?.goal ? deserializeSavingsGoal(route.params.goal) : null;
  const currency = activeSpace.space.baseCurrency; const { data: accounts = [] } = useAccounts();
  const beginWrite = usePlanWriteGuard(activeSpace.space.id, canWritePlan(activeSpace.role));
  const accountOptions = [{ label: "Ninguna", value: NONE_ACCOUNT }, ...selectableAccounts(accounts, editingGoal?.linkedAccountId ? [editingGoal.linkedAccountId] : []).map((a) => ({ label: a.name, value: a.id }))];
  const [name, setName] = useState(editingGoal?.name ?? ""); const [targetAmountMinor, setTargetAmountMinor] = useState<number | null>(editingGoal?.targetAmountMinor ?? null);
  const [hasTargetDate, setHasTargetDate] = useState(!!editingGoal?.targetDate); const [targetDate, setTargetDate] = useState<Date | null>(editingGoal?.targetDate ?? null);
  const [linkedAccountId, setLinkedAccountId] = useState<string | null>(editingGoal?.linkedAccountId ?? null); const [icon, setIcon] = useState(editingGoal?.icon ?? "savings"); const [goalColor, setGoalColor] = useState(editingGoal?.color ?? appearanceSwatches[0][1]);
  const [status, setStatus] = useState<GoalStatus>(editingGoal?.status ?? "active"); const [amountError, setAmountError] = useState<string>(); const [dialog, setDialog] = useState<"archive" | "delete" | null>(null);
  const discard = useDiscardChanges(navigation, [name, targetAmountMinor, hasTargetDate ? targetDate : null, linkedAccountId, icon, goalColor]);
  const notifySuccess = useSuccessNotice();
  const attempt = useRef<WriteAttempt>({});
  const createMutation = useCreateGoal(); const updateMutation = useUpdateGoal(); const statusMutation = useSetGoalStatus(); const deleteMutation = useDeleteGoal();
  const isPending = createMutation.isPending || updateMutation.isPending || statusMutation.isPending || deleteMutation.isPending;
  const submit = async () => {
    if (!name.trim()) {
      AppDialog.alert("Revisa los datos", "El nombre de la meta es obligatorio.");
      return;
    }
    if (targetAmountMinor === null || !isSafeAmountMinor(targetAmountMinor)) {
      setAmountError("Escribe un monto mayor que cero.");
      return;
    }
    setAmountError(undefined);
    try {
      const values = { name: name.trim(), targetAmountMinor, targetDate: hasTargetDate ? targetDate : null, linkedAccountId, icon, color: goalColor };
      if (editingGoal) await updateMutation.mutateAsync({ goalId: editingGoal.id, patch: values });
      else await createMutation.mutateAsync({ ...values, linkedAccountId: linkedAccountId ?? undefined, currency, attempt: attempt.current });
      notifySuccess(editingGoal ? "Meta actualizada" : "Meta creada");
      discard.leaveAfterSave(() => navigation.goBack());
    } catch (error) {
      showError(error, "No se guardó la meta");
    }
  };
  const toggleStatus = async () => { if (!editingGoal) return; const next = status === "active" ? "paused" : "active"; try { await statusMutation.mutateAsync({ goalId: editingGoal.id, status: next }); setStatus(next); } catch (error) { showError(error, "No se guardó el cambio"); } };
  const confirmAction = async () => { if (!editingGoal || !dialog) return; try { if (dialog === "archive") await statusMutation.mutateAsync({ goalId: editingGoal.id, status: "archived" }); else await deleteMutation.mutateAsync(editingGoal.id); setDialog(null); discard.leaveAfterSave(() => navigation.goBack()); } catch (error) { setDialog(null); showError(error, dialog === "archive" ? "No se archivó la meta" : "No se eliminó la meta"); } };
  const withWrite = (action: () => Promise<void>) => () => {
    if (beginWrite()) return action();
  };

  return (
    <PlanningForm
      title={editingGoal ? "Editar meta" : "Nueva meta"}
      description="Define cuánto necesitas. Podrás registrar tus aportes después."
      onBack={() => navigation.goBack()}
      amountError={amountError}
      emblem={{ icon: icon as MaterialIconName, color: goalColor }}
      amount={<AmountField label="Cuánto necesitas" appearance="hero" amountMinor={targetAmountMinor} currency={currency} onChangeAmount={(amount) => { setTargetAmountMinor(amount); setAmountError(undefined); }} error={!!amountError} errorText={amountError} />}
      submit={<AppButton title={editingGoal ? "Guardar cambios" : "Crear meta"} onPress={withWrite(submit)} loading={createMutation.isPending || updateMutation.isPending} disabled={statusMutation.isPending || deleteMutation.isPending} />}
    >
      {discard.dialog}
      <PlanFormGroup title="Tu objetivo">
        <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Ejemplo: Viaje" maxLength={100} />
        <AppSwitch label="Ponerle fecha" value={hasTargetDate} onValueChange={(value) => { setHasTargetDate(value); if (value && !targetDate) setTargetDate(new Date()); }} />
        {hasTargetDate ? <DateTimeField label="¿Para cuándo?" value={targetDate} onChange={setTargetDate} variant="date" /> : null}
      </PlanFormGroup>
      <OptionalFields title="Cuenta y personalización" hint="Elige dónde ahorras y cómo identificar tu meta" initiallyOpen={!!editingGoal?.linkedAccountId}>
        <SelectField label="Cuenta donde ahorras" value={linkedAccountId ?? NONE_ACCOUNT} options={accountOptions} onChange={(value) => setLinkedAccountId(value === NONE_ACCOUNT ? null : value)} />
        <Typography.LabelMedium>Ícono de la meta</Typography.LabelMedium>
        <View style={styles.grid}>
          {(Object.keys(ICONS) as (keyof typeof ICONS)[]).map((item) => (
            <Pressable key={item} accessibilityRole="button" accessibilityLabel={`Ícono: ${ICONS[item]}`} accessibilityState={{ selected: icon === item }} onPress={() => setIcon(item)} style={({ pressed }) => [styles.option, icon === item && styles.selected, pressed && styles.pressed]}>
              <MaterialIcons name={item} size={22} color={icon === item ? colors.textPrimary : colors.textSecondary} importantForAccessibility="no" />
            </Pressable>
          ))}
        </View>
        <Typography.LabelMedium>Color de la meta</Typography.LabelMedium>
        <View style={styles.grid}>
          {appearanceSwatches.map(([label, item]) => (
            <Pressable key={item} accessibilityRole="button" accessibilityLabel={`Color: ${label}`} accessibilityState={{ selected: goalColor === item }} onPress={() => setGoalColor(item)} style={({ pressed }) => [styles.option, goalColor === item && styles.selected, pressed && styles.pressed]}>
              <View style={[styles.swatch, { backgroundColor: item }]}>
                {goalColor === item ? <MaterialIcons name="check" size={16} color={colors.textInverse} importantForAccessibility="no" /> : null}
              </View>
            </Pressable>
          ))}
        </View>
      </OptionalFields>
      {editingGoal ? (
        <OptionalFields title="Administrar meta" hint="Cambiar su estado o eliminarla">
          {status === "active" || status === "paused" ? <AppButton variant="secondary" title={status === "active" ? "Pausar meta" : "Reactivar meta"} onPress={withWrite(toggleStatus)} loading={statusMutation.isPending} /> : null}
          {status !== "archived" ? <AppButton variant="secondary" title="Archivar meta" onPress={() => setDialog("archive")} /> : null}
          <AppButton variant="text" borderless textAndIconColor={colors.danger} title="Eliminar meta" onPress={() => setDialog("delete")} />
        </OptionalFields>
      ) : null}
      <ConfirmDialog visible={!!dialog} title={dialog === "archive" ? "Archivar meta" : "Eliminar meta"} message={!editingGoal ? "" : dialog === "archive" ? `Ya no verás «${editingGoal.name}» en Metas y no podrás recuperarla. Tus movimientos no cambian.` : `Se borrará «${editingGoal.name}». Tus movimientos no cambian.`} confirmLabel={dialog === "archive" ? "Archivar meta" : "Eliminar meta"} tone="destructive" loading={isPending} onConfirm={withWrite(confirmAction)} onCancel={() => setDialog(null)} />
    </PlanningForm>
  );
};
export default CreateGoal;
const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { minWidth: 48, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.borderSubtle, alignItems: "center", justifyContent: "center" },
  selected: { borderColor: colors.brandPrimary, backgroundColor: colors.surfaceElevated },
  pressed: { opacity: 0.7 },
  swatch: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
});
