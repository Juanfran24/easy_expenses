import React, { useRef, useState } from "react";
import { usePreventRemove } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { FinanceFormScaffold } from "@/src/components/FinanceFormScaffold";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { SelectField } from "@/src/components/SelectField";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { manageHouseholdMembership, newHouseholdRequestId } from "@/src/data/firebase/repositories/householdMembershipRepository";
import { auth } from "@/src/database";
import { isValidCurrencyCode, SUPPORTED_CURRENCIES } from "@/src/domain/money";
import { useActiveSpace } from "@/src/features/spaces";
import { timezoneLabel } from "@/src/features/spaces/timezoneLabel";
import { Navigation } from "@/src/utils";

const currencyNames: Record<string, string> = {
  COP: "Peso colombiano",
  USD: "Dólar estadounidense",
  EUR: "Euro",
};
const currencyOptions = Object.keys(SUPPORTED_CURRENCIES)
  .map((value) => ({ value, label: `${value} · ${currencyNames[value]}` }));
const intl = Intl as typeof Intl & { supportedValuesOf?: (key: "timeZone") => string[] };
const fallbackZones = ["America/Bogota", "America/Mexico_City", "America/New_York", "Europe/Madrid", "UTC"];

export default function CreateHousehold() {
  const navigation = Navigation();
  const { user } = useAuth();
  const { spaces } = useActiveSpace();
  const personal = spaces.find(({ space }) => space.type === "personal")?.space;
  const client = useQueryClient();
  const notifySuccess = useSuccessNotice();
  const [name, setName] = useState("");
  const [baseCurrency, setCurrency] = useState(personal && isValidCurrencyCode(personal.baseCurrency) ? personal.baseCurrency : "COP");
  const [timezone, setTimezone] = useState(() => personal?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Bogota");
  const [zoneOptions] = useState(() => [...new Set([timezone, ...fallbackZones, ...(intl.supportedValuesOf?.("timeZone") ?? [])])]
    .map((value) => ({ value, label: timezoneLabel(value) })));
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const requestId = useRef<string>(undefined);
  const pending = useRef(false);
  const discard = useDiscardChanges(navigation, [name, baseCurrency, timezone], !busy);
  usePreventRemove(busy, () => {});

  async function submit() {
    if (!user || auth.currentUser !== user || pending.current) return;
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 60) {
      setNameError("Escribe un nombre de 1 a 60 caracteres.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setSaveError(undefined);
    try {
      requestId.current ??= newHouseholdRequestId();
      const result = await manageHouseholdMembership({
        action: "createHousehold", requestId: requestId.current, name: trimmedName, baseCurrency, timezone,
      });
      if (auth.currentUser !== user) return;
      if (result.kind !== "household-created") throw new Error("Respuesta inesperada.");
      const spacesQuery = { queryKey: queryKeys.spaces(user.uid), exact: true };
      await client.cancelQueries(spacesQuery);
      if (auth.currentUser !== user) return;
      void client.invalidateQueries(spacesQuery);
      notifySuccess("Espacio creado");
      discard.leaveAfterSave(() => navigation.goBack());
    } catch {
      if (auth.currentUser === user) {
        setSaveError("No sabemos si se creó el espacio. Toca «Reintentar»: no se creará dos veces.");
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const locked = busy || Boolean(requestId.current && saveError);
  return (
    <FinanceFormScaffold scroll footer={<View style={{ gap: 8 }}>
      <AppButton title={saveError ? "Reintentar" : "Crear espacio"} onPress={submit} loading={busy} disabled={!user} />
      <AppButton title="Cancelar" variant="secondary" onPress={() => navigation.goBack()} disabled={busy} />
    </View>}>
      {discard.dialog}
      <ScreenBackHeader title="Crear espacio" onBack={() => navigation.goBack()} />
      <Typography.BodyMedium>Podrás invitar a otras personas después de crearlo.</Typography.BodyMedium>
      <TextField label="Nombre del espacio" helperText="Por ejemplo: Casa, Viaje o Negocio" value={name} onChangeText={(value) => { setName(value); setNameError(undefined); }}
        errorText={nameError} maxLength={60} disabled={locked} />
      <SelectField label="Moneda" value={baseCurrency} options={currencyOptions} onChange={setCurrency} disabled={locked} wrapValue />
      <SelectField label="Zona horaria" value={timezone} options={zoneOptions} onChange={setTimezone} disabled={locked}
        searchPlaceholder="Buscar zona horaria" wrapValue />
      <Typography.Caption>La moneda y la hora no se pueden cambiar después de crear el espacio.</Typography.Caption>
      {saveError ? <Typography.BodyMedium accessibilityRole="alert">{saveError}</Typography.BodyMedium> : null}
    </FinanceFormScaffold>
  );
}
