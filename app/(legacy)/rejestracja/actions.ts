"use server";

import { cookies, headers } from "next/headers";
import { sendAdminPushNotification } from "@/lib/push/adminPush";
import { createClient } from "@/lib/supabase/server";
import {
  hasAnyUtm,
  parseUtmCookie,
  sanitizeReferralSource,
  sanitizeUtmValue,
  UTM_COOKIE_NAME,
  type UtmParams,
} from "@/lib/utm";

export type RegisterActionResult = {
  error?: string;
  message?: string;
  redirectTo?: string;
};

function getValue(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function getSafeNextPath(nextPath?: string) {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "";
  }

  return nextPath;
}

async function getOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");

  if (origin) {
    return origin;
  }

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") ?? "http";

  return host ? `${proto}://${host}` : "";
}

export async function registerUser(
  formData: FormData
): Promise<RegisterActionResult> {
  const termsAccepted = getValue(formData, "termsAccepted");

  if (termsAccepted !== "accepted" && termsAccepted !== "on") {
    return { error: "Musisz zaakceptować regulamin, aby założyć konto." };
  }

  const fullName = getValue(formData, "fullName");
  const email = getValue(formData, "email");
  const password = getValue(formData, "password");
  const redirectAfterAuth = getSafeNextPath(getValue(formData, "nextPath")) || "/panel";

  if (!fullName || !email || !password) {
    return { error: "Uzupełnij wszystkie wymagane pola." };
  }

  if (password.length < 6) {
    return { error: "Hasło musi mieć co najmniej 6 znaków." };
  }

  const origin = await getOrigin();
  const cookieStore = await cookies();
  const cookieUtm = parseUtmCookie(cookieStore.get(UTM_COOKIE_NAME)?.value);
  const formUtm: UtmParams = {
    utm_source: sanitizeUtmValue(getValue(formData, "utm_source")),
    utm_medium: sanitizeUtmValue(getValue(formData, "utm_medium")),
    utm_campaign: sanitizeUtmValue(getValue(formData, "utm_campaign")),
    utm_content: sanitizeUtmValue(getValue(formData, "utm_content")),
  };
  const utm: UtmParams = cookieUtm ?? (hasAnyUtm(formUtm) ? formUtm : {});

  const referralSource = sanitizeReferralSource(getValue(formData, "referralSource"));
  const userMetadata: Record<string, string> = {
    full_name: fullName,
  };
  if (utm.utm_source) userMetadata.utm_source = utm.utm_source;
  if (utm.utm_medium) userMetadata.utm_medium = utm.utm_medium;
  if (utm.utm_campaign) userMetadata.utm_campaign = utm.utm_campaign;
  if (utm.utm_content) userMetadata.utm_content = utm.utm_content;
  if (referralSource) userMetadata.referral_source = referralSource;

  const emailRedirectTo = origin
    ? `${origin}/auth/callback?next=${encodeURIComponent(redirectAfterAuth)}`
    : undefined;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: userMetadata,
      emailRedirectTo,
    },
  });

  if (error) {
    return { error: error.message };
  }

  const sourceHint = utm.utm_source || referralSource;
  await sendAdminPushNotification({
    title: "👤 Nowa rejestracja konta",
    body: `${fullName} (${email})${sourceHint ? ` · źródło: ${sourceHint}` : ""}`,
    url: "/admin/pozyskanie",
    tag: `wm-register-${Date.now()}`,
  });

  if (data.session) {
    return { redirectTo: redirectAfterAuth };
  }

  return {
    message:
      "Konto zostało utworzone! Wysłaliśmy link aktywacyjny na Twój adres e-mail — kliknij go, aby aktywować konto i przejść dalej (sprawdź też folder Spam lub Oferty).",
  };
}
