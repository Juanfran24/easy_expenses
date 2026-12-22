import { httpsCallable } from "firebase/functions";
import { z } from "zod";
import { getHouseholdFunctions } from "@/src/data/firebase/householdFunctions";
import type { BankAlertChannel } from "../../../modules/bank-alerts";

export async function recordPrivacyConsent(version: string, expectedUid: string): Promise<void> {
  const record = httpsCallable<{ version: string; expectedUid: string }, unknown>(getHouseholdFunctions(), "recordPrivacyConsent");
  const { data } = await record({ version, expectedUid });
  z.object({ version: z.literal(version) }).parse(data);
}

const bankAlertConsent = { push: "bankAlertsPush", sms: "bankAlertsSms" } as const;

export async function recordBankAlertConsent(channel: BankAlertChannel, expectedUid: string): Promise<void> {
  const kind = bankAlertConsent[channel];
  const version = "v1";
  const record = httpsCallable<{ kind: string; version: string; expectedUid: string }, unknown>(getHouseholdFunctions(), "recordPrivacyConsent");
  const { data } = await record({ kind, version, expectedUid });
  z.object({ kind: z.literal(kind), version: z.literal(version) }).parse(data);
}
