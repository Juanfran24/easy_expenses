import { httpsCallable } from "firebase/functions";
import { z } from "zod";
import { getHouseholdFunctions } from "@/src/data/firebase/householdFunctions";
import type { BankAlertChannel } from "../../../modules/bank-alerts";
import { DETECTION_CONSENT_VERSION } from "../bank-alerts/detection/settings";

export async function recordPrivacyConsent(version: string, expectedUid: string): Promise<void> {
  const record = httpsCallable<{ version: string; expectedUid: string }, unknown>(getHouseholdFunctions(), "recordPrivacyConsent");
  const { data } = await record({ version, expectedUid });
  z.object({ version: z.literal(version) }).parse(data);
}

const bankAlertConsent = { push: "bankAlertsPush", sms: "bankAlertsSms" } as const;

export async function recordBankAlertConsent(channel: BankAlertChannel, expectedUid: string): Promise<void> {
  const kind = bankAlertConsent[channel];
  const version = DETECTION_CONSENT_VERSION[channel];
  const record = httpsCallable<{ kind: string; version: string; expectedUid: string }, unknown>(getHouseholdFunctions(), "recordPrivacyConsent");
  const { data } = await record({ kind, version, expectedUid });
  z.object({ kind: z.literal(kind), version: z.literal(version) }).parse(data);
}
