"use server";

import { revalidatePath } from "next/cache";
import { logCapacityRequestInterestNotification } from "@/lib/email/capacityRequestEmails";
import { resolveCapacityRequestRecipientUserId } from "@/lib/email/resolveCapacityRequestEmailContext";
import { createClient } from "@/lib/supabase/server";

export type CapacityRequestInterestResult = {
  error?: string;
  success?: string;
  redirectTo?: string;
};

function loginRedirect(returnTo: string) {
  const encoded = encodeURIComponent(returnTo);
  return `/logowanie?next=${encoded}&return_to=${encoded}`;
}

async function logCapacityRequestOwnerInterestIntent(
  capacityRequestId: string
): Promise<void> {
  let recipientUserId: string | null = null;

  try {
    recipientUserId = await resolveCapacityRequestRecipientUserId(
      capacityRequestId
    );
  } catch (error) {
    console.warn("Capacity request recipient resolver failed", {
      capacity_request_id: capacityRequestId,
      error: error instanceof Error ? error.message : "Unknown resolver error",
    });
  }

  try {
    logCapacityRequestInterestNotification({
      capacityRequestId,
      recipientUserId,
    });
  } catch (error) {
    console.warn("Capacity request email intent logging failed", {
      capacity_request_id: capacityRequestId,
      error: error instanceof Error ? error.message : "Unknown logging error",
    });
  }
}

export async function submitCapacityRequestInterest(
  capacityRequestId: string,
  returnTo: string
): Promise<CapacityRequestInterestResult> {
  const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/zapytania";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { redirectTo: loginRedirect(safeReturnTo) };
  }

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (companyError) {
    return { error: "Nie udało się sprawdzić profilu firmy." };
  }

  if (!company) {
    return {
      redirectTo: `/panel/profil?return_to=${encodeURIComponent(safeReturnTo)}`,
    };
  }

  const { data: request, error: requestError } = await supabase
    .from("capacity_requests")
    .select("id, status, expires_at")
    .eq("id", capacityRequestId)
    .eq("status", "active")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (requestError || !request) {
    return { error: "To zlecenie nie jest już aktywne." };
  }

  const interestId = crypto.randomUUID();
  const { error } = await supabase.from("capacity_request_interests").insert({
    id: interestId,
    capacity_request_id: capacityRequestId,
    company_id: company.id,
    user_id: user.id,
    status: "new",
  });

  if (error) {
    if (error.code === "23505" || error.message.includes("duplicate")) {
      return { error: "Twoja firma już zgłosiła zainteresowanie tym zleceniem." };
    }

    if (error.message.includes("own capacity request")) {
      return { error: "Nie możesz zgłosić zainteresowania własnym zleceniem." };
    }

    if (
      error.message.includes("not active") ||
      error.message.includes("expired") ||
      error.message.includes("row-level security")
    ) {
      return { error: "To zlecenie nie jest już aktywne." };
    }

    return { error: "Nie udało się zapisać zainteresowania. Spróbuj ponownie za chwilę." };
  }

  revalidatePath("/zapytania");
  revalidatePath(safeReturnTo);
  await logCapacityRequestOwnerInterestIntent(capacityRequestId);

  return {
    success:
      "Zgłoszenie zainteresowania zostało zapisane. Administrator może wykorzystać je do ręcznej obsługi zapytania. Dane kontaktowe zlecającego nie są automatycznie ujawniane na tym etapie.",
  };
}
