import { NextResponse, type NextRequest } from "next/server";
import { isWebPushConfigured } from "@/lib/push/adminPush";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function requireAdminUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return null;
  return user;
}

export async function GET() {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const configured = isWebPushConfigured();
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null;

  let subscribedCount = 0;
  let migrationMissing = false;

  try {
    const adminClient = createAdminClient();
    const { count, error } = await adminClient
      .from("admin_push_subscriptions")
      .select("id", { count: "exact", head: true });

    if (error) {
      if (
        error.code === "42P01" ||
        error.message.toLowerCase().includes("admin_push_subscriptions")
      ) {
        migrationMissing = true;
      }
    } else {
      subscribedCount = count ?? 0;
    }
  } catch {
    migrationMissing = true;
  }

  return NextResponse.json({
    configured,
    publicKey,
    subscribedCount,
    migrationMissing,
  });
}

export async function POST(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };

    const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
    const p256dh =
      typeof body.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
    const auth = typeof body.keys?.auth === "string" ? body.keys.auth.trim() : "";

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Nieprawidłowe dane subskrypcji push." },
        { status: 400 }
      );
    }

    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
    const adminClient = createAdminClient();

    const { error } = await adminClient
      .from("admin_push_subscriptions")
      .upsert(
        {
          user_id: user.id,
          endpoint,
          p256dh,
          auth,
          user_agent: userAgent,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );

    if (error) {
      return NextResponse.json(
        { error: "Nie udało się zapisać subskrypcji push." },
        { status: 500 }
      );
    }

    const { count } = await adminClient
      .from("admin_push_subscriptions")
      .select("id", { count: "exact", head: true });

    return NextResponse.json({ ok: true, subscribedCount: count ?? 1 });
  } catch {
    return NextResponse.json(
      { error: "Błąd zapisu subskrypcji push." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { endpoint?: unknown };
    const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
    if (!endpoint) {
      return NextResponse.json({ error: "Brak endpointu." }, { status: 400 });
    }

    const adminClient = createAdminClient();
    await adminClient
      .from("admin_push_subscriptions")
      .delete()
      .eq("endpoint", endpoint)
      .eq("user_id", user.id);

    const { count } = await adminClient
      .from("admin_push_subscriptions")
      .select("id", { count: "exact", head: true });

    return NextResponse.json({ ok: true, subscribedCount: count ?? 0 });
  } catch {
    return NextResponse.json(
      { error: "Nie udało się usunąć subskrypcji." },
      { status: 400 }
    );
  }
}
