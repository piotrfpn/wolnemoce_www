import "server-only";

import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminPushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export type AdminPushDispatchResult = {
  configured: boolean;
  sent: number;
  failed: number;
  removed: number;
};

const DEFAULT_VAPID_SUBJECT = "mailto:kontakt@wolnemoce.com";

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function configureWebPush(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || DEFAULT_VAPID_SUBJECT;

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendAdminPushNotification(
  payload: AdminPushPayload
): Promise<AdminPushDispatchResult> {
  if (!configureWebPush()) {
    return { configured: false, sent: 0, failed: 0, removed: 0 };
  }

  try {
    const adminClient = createAdminClient();

    const { data: adminProfiles, error: profilesError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("role", "admin");

    if (profilesError || !adminProfiles || adminProfiles.length === 0) {
      return { configured: true, sent: 0, failed: 0, removed: 0 };
    }

    const adminIds = adminProfiles.map((p) => p.id);

    const { data: subscriptions, error: subsError } = await adminClient
      .from("admin_push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", adminIds);

    if (subsError || !subscriptions || subscriptions.length === 0) {
      return { configured: true, sent: 0, failed: 0, removed: 0 };
    }

    const message = JSON.stringify({
      title: payload.title.slice(0, 120),
      body: payload.body.slice(0, 240),
      url: payload.url || "/admin",
      tag: payload.tag || "wolnemoce-admin",
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            message
          );
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const statusCode =
            typeof err === "object" &&
            err !== null &&
            "statusCode" in err &&
            typeof (err as { statusCode?: unknown }).statusCode === "number"
              ? (err as { statusCode: number }).statusCode
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await adminClient
        .from("admin_push_subscriptions")
        .delete()
        .in("id", staleIds);
    }

    return {
      configured: true,
      sent,
      failed,
      removed: staleIds.length,
    };
  } catch (err) {
    console.warn("Admin push notification dispatch failed", {
      message: err instanceof Error ? err.message : "UnknownError",
    });
    return { configured: true, sent: 0, failed: 1, removed: 0 };
  }
}
