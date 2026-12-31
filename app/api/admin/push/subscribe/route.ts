import { NextResponse, type NextRequest } from "next/server";
import { isWebPushConfigured } from "@/lib/push/adminPush";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type AdminDeviceSummary = {
  email: string;
  count: number;
};

async function requireAdminUser() {
  const supabase = await createClient();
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

async function loadAdminDeviceSummary(currentEndpoint?: string | null): Promise<{
  subscribedCount: number;
  adminDevices: AdminDeviceSummary[];
  isCurrentEndpointInDb: boolean;
  migrationMissing: boolean;
}> {
  const adminClient = createAdminClient();

  const [profilesRes, subsRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id, email, full_name")
      .eq("role", "admin"),
    adminClient
      .from("admin_push_subscriptions")
      .select("id, user_id, endpoint"),
  ]);

  if (subsRes.error) {
    const isMissing =
      subsRes.error.code === "42P01" ||
      subsRes.error.message.toLowerCase().includes("admin_push_subscriptions");
    return {
      subscribedCount: 0,
      adminDevices: [],
      isCurrentEndpointInDb: false,
      migrationMissing: isMissing,
    };
  }

  const subs = subsRes.data ?? [];
  const countByUserId = new Map<string, number>();
  let isCurrentEndpointInDb = false;

  for (const sub of subs) {
    countByUserId.set(sub.user_id, (countByUserId.get(sub.user_id) ?? 0) + 1);
    if (currentEndpoint && sub.endpoint === currentEndpoint) {
      isCurrentEndpointInDb = true;
    }
  }

  const authUsersRes = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  const emailByUserId = new Map<string, string>();
  for (const u of authUsersRes.data?.users ?? []) {
    if (u.id && u.email) {
      emailByUserId.set(u.id, u.email);
    }
  }

  const adminDevices: AdminDeviceSummary[] = (profilesRes.data ?? []).map(
    (p) => ({
      email: p.email || emailByUserId.get(p.id) || p.full_name || "Admin",
      count: countByUserId.get(p.id) ?? 0,
    })
  );

  return {
    subscribedCount: subs.length,
    adminDevices,
    isCurrentEndpointInDb,
    migrationMissing: false,
  };
}

export async function GET(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const configured = isWebPushConfigured();
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null;
  const endpointParam = request.nextUrl.searchParams.get("endpoint");

  try {
    const summary = await loadAdminDeviceSummary(endpointParam);
    return NextResponse.json({
      configured,
      publicKey,
      ...summary,
    });
  } catch {
    return NextResponse.json({
      configured,
      publicKey,
      subscribedCount: 0,
      adminDevices: [],
      isCurrentEndpointInDb: false,
      migrationMissing: true,
    });
  }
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

    const summary = await loadAdminDeviceSummary(endpoint);

    return NextResponse.json({
      ok: true,
      subscribedCount: summary.subscribedCount,
      adminDevices: summary.adminDevices,
    });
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

    const summary = await loadAdminDeviceSummary(null);

    return NextResponse.json({
      ok: true,
      subscribedCount: summary.subscribedCount,
      adminDevices: summary.adminDevices,
    });
  } catch {
    return NextResponse.json(
      { error: "Nie udało się usunąć subskrypcji." },
      { status: 400 }
    );
  }
}
