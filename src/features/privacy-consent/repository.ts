import { httpsCallable } from "firebase/functions";
import { z } from "zod";
import { getHouseholdFunctions } from "@/src/data/firebase/householdFunctions";

export async function recordPrivacyConsent(version: string, expectedUid: string): Promise<void> {
  const record = httpsCallable<{ version: string; expectedUid: string }, unknown>(getHouseholdFunctions(), "recordPrivacyConsent");
  const { data } = await record({ version, expectedUid });
  z.object({ version: z.literal(version) }).parse(data);
}
