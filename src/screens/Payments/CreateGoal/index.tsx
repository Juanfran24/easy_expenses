import React, { useState } from "react";
import { Alert, StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { RouteProp, useRoute } from "@react-navigation/native";
import { AmountField } from "@/src/components/AmountField";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { DateTimeField } from "@/src/components/DateTimeField";
import { FlexBox } from "@/src/components/FlexBox";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import AppTopBar from "@/src/components/AppTopBar";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { SelectField } from "@/src/components/SelectField";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { useActiveSpace } from "@/src/features/spaces";
import { useCreateGoal, useDeleteGoal, useSetGoalStatus, useUpdateGoal } from "@/src/features/goals";
import { deserializeSavingsGoal, GoalStatus } from "@/src/models/SavingsGoal";
import { RootStackParamList } from "@/src/navigation";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";

type RouteProps = RouteProp<RootStackParamList, "CreateGoal">;
type MaterialIconName = React.ComponentProps<typeof MaterialIcons>["name"];
const ICONS: MaterialIconName[] = ["savings", "flight", "home", "directions-car", "school", "medical-services", "redeem", "beach-access", "laptop", "category"];
const COLORS = ["#FAFAFA", "#37CAA0", "#7667F9", "#FD5EED", "#FDA23B", "#FD523B", "#3BC3FD", "#74DB6B"];
const NONE_ACCOUNT = "__none__";

const CreateGoal = () => {
  const navigation = Navigation(); const route = useRoute<RouteProps>(); const editingGoal = route.params?.goal ? deserializeSavingsGoal(route.params.goal) : null;
  const { activeSpace } = useActiveSpace(); const currency = activeSpace?.space.baseCurrency ?? "COP"; const { data: accounts = [] } = useAccounts();
  const accountOptions = [{ label: "Ninguna", value: NONE_ACCOUNT }, ...selectableAccounts(accounts, editingGoal?.linkedAccountId ? [editingGoal.linkedAccountId] : []).map((a) => ({ label: a.name, value: a.id }))];
  const [name, setName] = useState(editingGoal?.name ?? ""); const [targetAmountMinor, setTargetAmountMinor] = useState<number | null>(editingGoal?.targetAmountMinor ?? null);
  const [hasTargetDate, setHasTargetDate] = useState(!!editingGoal?.targetDate); const [targetDate, setTargetDate] = useState<Date | null>(editingGoal?.targetDate ?? null);
  const [linkedAccountId, setLinkedAccountId] = useState<string | null>(editingGoal?.linkedAccountId ?? null); const [icon, setIcon] = useState(editingGoal?.icon ?? "savings"); const [goalColor, setGoalColor] = useState(editingGoal?.color ?? COLORS[1]);
  const [status, setStatus] = useState<GoalStatus>(editingGoal?.status ?? "active"); const [amountError, setAmountError] = useState<string>(); const [dialog, setDialog] = useState<"archive" | "delete" | null>(null);
  const createMutation = useCreateGoal(); const updateMutation = useUpdateGoal(); const statusMutation = useSetGoalStatus(); const deleteMutation = useDeleteGoal();
  const isPending = createMutation.isPending || updateMutation.isPending || statusMutation.isPending || deleteMutation.isPending;
  const submit = async () => { if (!name.trim()) { Alert.alert("Error", "El nombre de la meta es obligatorio."); return; } if (targetAmountMinor === null || !isSafeAmountMinor(targetAmountMinor)) { setAmountError("El monto objetivo debe ser mayor que cero."); return; } setAmountError(undefined); try { const values = { name: name.trim(), targetAmountMinor, targetDate: hasTargetDate ? targetDate : null, linkedAccountId, icon, color: goalColor }; if (editingGoal) await updateMutation.mutateAsync({ goalId: editingGoal.id, patch: values }); else await createMutation.mutateAsync({ ...values, linkedAccountId: linkedAccountId ?? undefined, currency }); navigation.goBack(); } catch (error) { Alert.alert("Error", error instanceof Error ? error.message : "No se pudo guardar la meta."); } };
  const toggleStatus = async () => { if (!editingGoal) return; const next = status === "active" ? "paused" : "active"; try { await statusMutation.mutateAsync({ goalId: editingGoal.id, status: next }); setStatus(next); } catch (error) { Alert.alert("Error", error instanceof Error ? error.message : "No se pudo cambiar el estado."); } };
  const confirmAction = async () => { if (!editingGoal || !dialog) return; try { if (dialog === "archive") await statusMutation.mutateAsync({ goalId: editingGoal.id, status: "archived" }); else await deleteMutation.mutateAsync(editingGoal.id); setDialog(null); navigation.goBack(); } catch (error) { Alert.alert("Error", error instanceof Error ? error.message : "No se pudo completar la acción."); } };
  return <ScreenScaffold scroll><AppTopBar title={editingGoal ? "Editar meta" : "Nueva meta"} onBack={() => navigation.goBack()} /><View style={styles.form}>
    <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Ejemplo: Viaje" />
    <AmountField label="Monto objetivo" amountMinor={targetAmountMinor} currency={currency} onChangeAmount={setTargetAmountMinor} error={!!amountError} errorText={amountError} />
    <AppSwitch label="Con fecha objetivo" value={hasTargetDate} onValueChange={(value) => { setHasTargetDate(value); if (value && !targetDate) setTargetDate(new Date()); }} />
    {hasTargetDate ? <DateTimeField label="Fecha objetivo" value={targetDate} onChange={setTargetDate} variant="date" /> : null}
    <SelectField label="Cuenta vinculada" value={linkedAccountId ?? NONE_ACCOUNT} options={accountOptions} onChange={(value) => setLinkedAccountId(value === NONE_ACCOUNT ? null : value)} />
    <Typography.H6.SemiBold>Seleccionar ícono</Typography.H6.SemiBold><FlexBox style={styles.iconGrid}>{ICONS.map((item) => <TouchableOpacity key={item} accessibilityRole="button" accessibilityLabel={`Ícono ${item}`} onPress={() => setIcon(item)} style={[styles.iconButton, icon === item && styles.selected]}><MaterialIcons name={item} size={24} color={colors.primary.main} /></TouchableOpacity>)}</FlexBox>
    <Typography.H6.SemiBold>Seleccionar color</Typography.H6.SemiBold><FlexBox style={styles.colorRow}>{COLORS.map((item) => <TouchableOpacity key={item} accessibilityRole="button" accessibilityLabel={`Color ${item}`} onPress={() => setGoalColor(item)} style={[styles.colorSelection, goalColor === item && styles.selectedColor]}><View style={[styles.colorCircle, { backgroundColor: item }]} /></TouchableOpacity>)}</FlexBox>
  </View><View style={styles.actions}><AppButton title={editingGoal ? "Guardar cambios" : "Crear meta"} onPress={submit} loading={createMutation.isPending || updateMutation.isPending} />
    {editingGoal && (status === "active" || status === "paused") ? <AppButton variant="secondary" title={status === "active" ? "Pausar meta" : "Reactivar meta"} onPress={toggleStatus} loading={statusMutation.isPending} /> : null}
    {editingGoal && status !== "archived" ? <AppButton variant="destructive" title="Archivar meta" onPress={() => setDialog("archive")} /> : null}
    {editingGoal ? <AppButton variant="destructive" title="Eliminar meta" onPress={() => setDialog("delete")} /> : null}
  </View><ConfirmDialog visible={!!dialog} title={dialog === "archive" ? "Archivar meta" : "Eliminar meta"} message={editingGoal ? `¿${dialog === "archive" ? "Archivar" : "Eliminar"} la meta "${editingGoal.name}"? Los aportes y movimientos ya registrados no se eliminarán.` : ""} confirmLabel={dialog === "archive" ? "Archivar meta" : "Eliminar meta"} tone="destructive" loading={isPending} onConfirm={confirmAction} onCancel={() => setDialog(null)} /></ScreenScaffold>;
};
export default CreateGoal;
const styles = StyleSheet.create({ form: { marginTop: spacing[16], marginBottom: spacing[32], gap: formFieldGap }, actions: { marginBottom: spacing[32], gap: spacing[12] }, iconGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, iconButton: { backgroundColor: colors.backgrounds.medium, borderRadius: 10, width: 52, height: 52, alignItems: "center", justifyContent: "center" }, selected: { borderWidth: 2, borderColor: colors.primary.main }, colorRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, colorSelection: { padding: 3, borderRadius: 16 }, selectedColor: { borderWidth: 2, borderColor: colors.primary.main }, colorCircle: { width: 28, height: 28, borderRadius: 14 } });
