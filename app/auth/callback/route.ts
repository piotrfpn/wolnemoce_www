import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sendAdminPushNotification } from "@/lib/push/adminPush";
import { getSafeNextPath } from "@/lib/safeNextPath";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  GOOGLE_SIGNUP_UTM_HASH_PARAM,
  resolveGoogleCallbackAttributionParams,
  serializeGoogleSignupUtm,
} from "@/lib/utm";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const redirectPath = getSafeNextPath(requestUrl.searchParams.get("next"), "/panel");

  if (!code) {
    return NextResponse.redirect(new URL("/logowanie?error=oauth", request.url));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Google OAuth callback failed");
    return NextResponse.redirect(new URL("/logowanie?error=oauth", request.url));
  }

  const authUser = data?.user ?? null;
  if (authUser) {
    const { data: userProfile } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", authUser.id)
      .maybeSingle();

    if (userProfile?.role !== "admin") {
      const createdAtMs = authUser.created_at
        ? Date.parse(authUser.created_at)
        : 0;
      const isNewAccount =
        createdAtMs > 0 && Date.now() - createdAtMs < 2 * 60 * 1000;
      const displayName =
        userProfile?.full_name?.trim() ||
        authUser.email ||
        "Użytkownik";

      await sendAdminPushNotification({
        title: isNewAccount
          ? "👤 Nowa rejestracja (Google / e-mail)"
          : "🔑 Logowanie użytkownika",
        body: `${displayName} (${authUser.email ?? "brak e-maila"})`,
        url: "/admin/pozyskanie",
        tag: `wm-auth-${authUser.id}`,
      });
    }
  }

  const user = data.user;

  if (user && data.session && requestUrl.searchParams.has(GOOGLE_SIGNUP_UTM_HASH_PARAM)) {
    try {
      const snapshot = serializeGoogleSignupUtm(requestUrl.searchParams);
      const snapshotHash = createHash("sha256").update(snapshot).digest("hex");
      if (snapshotHash === requestUrl.searchParams.get(GOOGLE_SIGNUP_UTM_HASH_PARAM)) {
        // The RPC matches the hash against the original redirect and PKCE flow recorded by Auth.
        const proofHash = createHash("sha256").update(`${code}:${snapshotHash}`).digest("hex");
        // UTM-03: Pass p_utm_* = null (deferred for Google OAuth) while preserving p_referral_source.
        const attributionParams = resolveGoogleCallbackAttributionParams(
          requestUrl.searchParams
        );
        const { error: attributionError } = await createAdminClient()
          .rpc("finalize_google_signup_attribution", {
            p_user_id: user.id,
            p_signup_proof_sha256: proofHash,
            ...attributionParams,
          })
          .abortSignal(AbortSignal.timeout(1500));
        if (attributionError) {
          console.warn("Failed to persist Google signup attribution", { code: attributionError.code });
        }
      }
    } catch {
      console.warn("Failed to persist Google signup attribution");
    }
  }

  return NextResponse.redirect(new URL(redirectPath, request.url));
}
