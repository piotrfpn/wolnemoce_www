import { NextResponse } from "next/server";
import { sendAdminPushNotification } from "@/lib/push/adminPush";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const result = await sendAdminPushNotification({
    title: "🔔 WolneMoce — test powiadomień",
    body: "Powiadomienia push na tym urządzeniu działają poprawnie!",
    url: "/admin",
    tag: "wolnemoce-test",
  });

  return NextResponse.json(result);
}
