import plDictionary from "@/lib/i18n/dictionaries/pl";

export const ALLOWED_REFERRAL_SOURCES = [
  "facebook",
  "instagram",
  "linkedin",
  "google",
  "recommendation",
  "industry_event",
  "other",
] as const;

export type AllowedReferralSource = (typeof ALLOWED_REFERRAL_SOURCES)[number];

export type ReferralPromptAction = "save" | "dismiss";

export type ReferralPromptOutcome =
  | "saved"
  | "dismissed"
  | "already_answered"
  | "already_dismissed"
  | "no_profile";

export const UNKNOWN_REFERRAL_SOURCE_LABEL = "Nieznane źródło" as const;

const ALLOWED_SET = new Set<string>(ALLOWED_REFERRAL_SOURCES);

const TERMINAL_OUTCOMES = new Set<string>([
  "saved",
  "dismissed",
  "already_answered",
  "already_dismissed",
  "no_profile",
]);

export function normalizeReferralSourceInput(
  raw: string | null | undefined
): AllowedReferralSource | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (!ALLOWED_SET.has(normalized)) return null;
  return normalized as AllowedReferralSource;
}

const REFERRAL_SOURCE_LABEL_MAP = new Map<AllowedReferralSource, string>(
  plDictionary.auth.register.referralOptions.flatMap((option) => {
    const normalized = normalizeReferralSourceInput(option.value);
    return normalized ? ([[normalized, option.label]] as const) : [];
  })
);

export const REFERRAL_SOURCE_LABELS_PL: Readonly<
  Record<AllowedReferralSource, string>
> = Object.freeze(
  Object.fromEntries(
    ALLOWED_REFERRAL_SOURCES.map((code) => [
      code,
      REFERRAL_SOURCE_LABEL_MAP.get(code) ?? code,
    ])
  ) as Record<AllowedReferralSource, string>
);

export function getReferralSourceLabel(
  raw: string | null | undefined,
  fallback: string = UNKNOWN_REFERRAL_SOURCE_LABEL
): string {
  const normalized = normalizeReferralSourceInput(raw);
  if (!normalized) return fallback;
  return REFERRAL_SOURCE_LABEL_MAP.get(normalized) ?? fallback;
}

export function parseReferralPromptStatus(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const record = data as { should_show?: unknown };
  return record.should_show === true;
}

export function parseReferralPromptOutcome(
  data: unknown
): ReferralPromptOutcome | null {
  if (!data || typeof data !== "object") return null;
  const status = (data as { status?: unknown }).status;
  if (typeof status !== "string" || !TERMINAL_OUTCOMES.has(status)) {
    return null;
  }
  return status as ReferralPromptOutcome;
}

export type ReferralPromptRpcClient = {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
  };
  rpc: (
    fn: "get_my_referral_prompt_status" | "submit_my_referral_source",
    args?: { p_action: ReferralPromptAction; p_referral_source: string | null }
  ) => PromiseLike<{
    data: unknown;
    error: { message?: string; code?: string } | null;
  }>;
};

/**
 * Fetches whether the currently authenticated user should see the one-time
 * voluntary referral survey. Fails closed (returns false) on any error or
 * unauthenticated state — never guesses or blocks portal access.
 */
export async function fetchMyReferralPromptShouldShow(
  client: ReferralPromptRpcClient
): Promise<boolean> {
  try {
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    if (authError || !user) return false;

    const { data, error } = await client.rpc("get_my_referral_prompt_status");
    if (error) return false;

    return parseReferralPromptStatus(data);
  } catch {
    return false;
  }
}

export type SubmitReferralPromptResult =
  | { ok: true; status: ReferralPromptOutcome }
  | { ok: false; code: "unauthenticated" | "invalid_input" | "rpc_error" };

/**
 * Validates user action and invokes `submit_my_referral_source` RPC strictly
 * via the authenticated user session (never service_role, never accepts userId).
 */
export async function submitMyReferralPrompt(
  client: ReferralPromptRpcClient,
  action: ReferralPromptAction,
  referralSource?: string | null
): Promise<SubmitReferralPromptResult> {
  if (action !== "save" && action !== "dismiss") {
    return { ok: false, code: "invalid_input" };
  }

  let validatedSource: AllowedReferralSource | null = null;
  if (action === "save") {
    validatedSource = normalizeReferralSourceInput(referralSource);
    if (!validatedSource) {
      return { ok: false, code: "invalid_input" };
    }
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    if (authError || !user) {
      return { ok: false, code: "unauthenticated" };
    }

    const { data, error } = await client.rpc("submit_my_referral_source", {
      p_action: action,
      p_referral_source: action === "save" ? validatedSource : null,
    });

    if (error) {
      return { ok: false, code: "rpc_error" };
    }

    const outcome = parseReferralPromptOutcome(data);
    if (!outcome) {
      return { ok: false, code: "rpc_error" };
    }

    return { ok: true, status: outcome };
  } catch {
    return { ok: false, code: "rpc_error" };
  }
}
