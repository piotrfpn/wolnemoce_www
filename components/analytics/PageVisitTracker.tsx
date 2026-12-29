"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { defaultLocale, type Locale } from "@/lib/i18n/config";
import { readUtmFromBrowser } from "@/lib/utm";

const SESSION_KEY = "wm_visit_sid";

function getOrCreateSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function PageVisitTracker({
  locale = defaultLocale,
}: {
  locale?: Locale;
}) {
  const pathname = usePathname();
  const lastTrackedRef = useRef<{ path: string; ts: number }>({
    path: "",
    ts: 0,
  });

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/api")) {
      return;
    }

    const now = Date.now();
    if (
      lastTrackedRef.current.path === pathname &&
      now - lastTrackedRef.current.ts < 2500
    ) {
      return;
    }
    lastTrackedRef.current = { path: pathname, ts: now };

    const sessionId = getOrCreateSessionId();
    const utm = readUtmFromBrowser();

    void fetch("/api/track/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        locale,
        sessionId,
        referrer: document.referrer || "",
        utmSource: utm?.utm_source ?? null,
        utmCampaign: utm?.utm_campaign ?? null,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, locale]);

  return null;
}
