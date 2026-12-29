import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const BOT_PATTERN =
  /bot|crawler|spider|slurp|headless|lighthouse|pingdom|uptime|facebookexternalhit|whatsapp|telegrambot|bytespider|ahrefs|semrush|mj12bot|yandex|bingpreview|google-inspectiontool/i;

function detectDeviceType(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent)) {
    return "tablet";
  }
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent)) {
    return "mobile";
  }
  return "desktop";
}

function extractReferrerHost(rawReferrer: unknown): string | null {
  if (typeof rawReferrer !== "string" || !rawReferrer.trim()) return null;
  try {
    const host = new URL(rawReferrer).hostname.replace(/^www\./i, "").toLowerCase();
    if (!host || host === "wolnemoce.com" || host === "wolnemoce.pl" || host === "localhost") {
      return null;
    }
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

function cleanString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

export async function POST(request: NextRequest) {
  try {
    const userAgent = request.headers.get("user-agent") || "";
    if (!userAgent || BOT_PATTERN.test(userAgent)) {
      return new NextResponse(null, { status: 204 });
    }

    const body = (await request.json()) as {
      path?: unknown;
      locale?: unknown;
      sessionId?: unknown;
      referrer?: unknown;
      utmSource?: unknown;
      utmCampaign?: unknown;
    };

    const rawPath = cleanString(body.path, 300);
    const sessionId = cleanString(body.sessionId, 80);

    if (!rawPath || !rawPath.startsWith("/") || !sessionId) {
      return new NextResponse(null, { status: 204 });
    }

    if (rawPath.startsWith("/admin") || rawPath.startsWith("/api")) {
      return new NextResponse(null, { status: 204 });
    }

    let userId: string | null = null;
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        // Do not pollute visitor stats with admin browsing
        if (profile?.role === "admin") {
          return new NextResponse(null, { status: 204 });
        }
        userId = user.id;
      }
    } catch {
      // non-blocking auth lookup
    }

    const country = cleanString(request.headers.get("x-vercel-ip-country"), 8);
    const deviceType = detectDeviceType(userAgent);
    const locale = cleanString(body.locale, 10);
    const referrerHost = extractReferrerHost(body.referrer);
    const utmSource = cleanString(body.utmSource, 120);
    const utmCampaign = cleanString(body.utmCampaign, 120);

    const adminClient = createAdminClient();
    await adminClient.from("page_visits").insert({
      session_id: sessionId,
      user_id: userId,
      path: rawPath,
      locale,
      country,
      device_type: deviceType,
      referrer_host: referrerHost,
      utm_source: utmSource,
      utm_campaign: utmCampaign,
    });
  } catch {
    // never fail page rendering or client requests
  }

  return new NextResponse(null, { status: 204 });
}
