import { NextResponse, type NextRequest } from "next/server";
import { sendAdminPushNotification } from "@/lib/push/adminPush";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      event?: string;
      title?: string;
      companyName?: string;
    };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .maybeSingle();

    // Avoid spamming admin push notifications when an admin logs in themselves
    if (body.event === "login" && profile?.role === "admin") {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const displayName =
      profile?.full_name?.trim() || user.email || "Użytkownik";

    if (body.event === "login") {
      await sendAdminPushNotification({
        title: "🔑 Logowanie użytkownika",
        body: `${displayName} (${user.email ?? "brak e-maila"}) zalogował się do portalu.`,
        url: "/admin/pozyskanie",
        tag: `wm-login-${user.id}`,
      });
    } else if (body.event === "offer_pending") {
      const offerTitle =
        typeof body.title === "string" && body.title.trim()
          ? body.title.trim().slice(0, 120)
          : "Nowa oferta";
      const companyName =
        typeof body.companyName === "string" && body.companyName.trim()
          ? body.companyName.trim().slice(0, 80)
          : displayName;
      await sendAdminPushNotification({
        title: "📦 Nowa oferta do akceptacji",
        body: `${companyName}: ${offerTitle}`,
        url: "/admin",
        tag: `wm-offer-${Date.now()}`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
