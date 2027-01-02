"use server";

import {
  submitMyReferralPrompt,
  type ReferralPromptAction,
  type ReferralPromptRpcClient,
  type SubmitReferralPromptResult,
} from "@/lib/referralPrompt";
import { createClient } from "@/lib/supabase/server";

export async function submitVoluntaryReferralAction(
  action: ReferralPromptAction,
  referralSource?: string | null
): Promise<SubmitReferralPromptResult> {
  const supabase = await createClient();
  return submitMyReferralPrompt(
    supabase as unknown as ReferralPromptRpcClient,
    action,
    referralSource
  );
}
