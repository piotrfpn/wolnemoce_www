"use client";

import { useEffect, useState } from "react";

type AdminDeviceSummary = {
  email: string;
  count: number;
};

type PushStatusResponse = {
  configured: boolean;
  publicKey: string | null;
  subscribedCount: number;
  adminDevices: AdminDeviceSummary[];
  isCurrentEndpointInDb: boolean;
  migrationMissing: boolean;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function AdminPushCard() {
  const [status, setStatus] = useState<PushStatusResponse | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isIosNonStandalone, setIsIosNonStandalone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const ua = navigator.userAgent || "";
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsIosNonStandalone(isIos && !isStandalone);

    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setIsSupported(supported);

    async function init() {
      let existingSub: PushSubscription | null = null;

      if (supported) {
        try {
          const registration = await navigator.serviceWorker.register("/sw.js");
          existingSub = await registration.pushManager.getSubscription();
        } catch {
          // ignore service worker init error
        }
      }

      try {
        const endpointQuery = existingSub?.endpoint
          ? `?endpoint=${encodeURIComponent(existingSub.endpoint)}`
          : "";
        const res = await fetch(`/api/admin/push/subscribe${endpointQuery}`, {
          cache: "no-store",
        });

        if (res.ok) {
          const data = (await res.json()) as PushStatusResponse;
          setStatus(data);

          // Auto-resync: if browser has an active subscription & permission,
          // but the endpoint was removed/expired in DB, re-register it silently.
          if (
            existingSub &&
            !data.isCurrentEndpointInDb &&
            data.configured &&
            !data.migrationMissing &&
            Notification.permission === "granted"
          ) {
            const json = existingSub.toJSON();
            if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
              const syncRes = await fetch("/api/admin/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  endpoint: json.endpoint,
                  keys: json.keys,
                }),
              });
              if (syncRes.ok) {
                const synced = (await syncRes.json()) as {
                  subscribedCount?: number;
                  adminDevices?: AdminDeviceSummary[];
                };
                setStatus((prev) =>
                  prev
                    ? {
                        ...prev,
                        subscribedCount:
                          synced.subscribedCount ?? prev.subscribedCount,
                        adminDevices: synced.adminDevices ?? prev.adminDevices,
                        isCurrentEndpointInDb: true,
                      }
                    : prev
                );
                setIsSubscribed(true);
                setFeedback(
                  "Subskrypcja tego urządzenia została automatycznie odnowiona."
                );
                return;
              }
            }
          }

          setIsSubscribed(Boolean(existingSub && data.isCurrentEndpointInDb));
        }
      } catch {
        // ignore initial status fetch error
      }
    }

    init();
  }, []);

  async function handleEnablePush() {
    if (!status?.publicKey) return;
    setBusy(true);
    setError("");
    setFeedback("");

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError(
          "Brak zgody na powiadomienia w przeglądarce. Zezwól na powiadomienia w ustawieniach telefonu."
        );
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            status.publicKey
          ) as unknown as BufferSource,
        });
      }

      const json = subscription.toJSON();
      const res = await fetch("/api/admin/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        subscribedCount?: number;
        adminDevices?: AdminDeviceSummary[];
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Nie udało się zapisać subskrypcji.");
        return;
      }

      setIsSubscribed(true);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              subscribedCount: data.subscribedCount ?? prev.subscribedCount + 1,
              adminDevices: data.adminDevices ?? prev.adminDevices,
              isCurrentEndpointInDb: true,
            }
          : prev
      );
      setFeedback("Powiadomienia push na tym urządzeniu zostały włączone!");
    } catch {
      setError(
        "Nie udało się włączyć powiadomień. Na iPhonie najpierw dodaj stronę do ekranu początkowego."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDisablePush() {
    setBusy(true);
    setError("");
    setFeedback("");

    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await registration?.pushManager.getSubscription();

      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        const res = await fetch("/api/admin/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            subscribedCount?: number;
            adminDevices?: AdminDeviceSummary[];
          };
          setStatus((prev) =>
            prev
              ? {
                  ...prev,
                  subscribedCount: data.subscribedCount ?? 0,
                  adminDevices: data.adminDevices ?? prev.adminDevices,
                  isCurrentEndpointInDb: false,
                }
              : prev
          );
        }
      }

      setIsSubscribed(false);
      setFeedback("Powiadomienia push na tym urządzeniu zostały wyłączone.");
    } catch {
      setError("Nie udało się wyłączyć powiadomień.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTestPush() {
    setBusy(true);
    setError("");
    setFeedback("");

    try {
      const res = await fetch("/api/admin/push/test", { method: "POST" });
      const data = (await res.json()) as {
        configured?: boolean;
        sent?: number;
        failed?: number;
      };
      if (!res.ok) {
        setError("Nie udało się wysłać testowego powiadomienia.");
        return;
      }
      if (!data.configured) {
        setError("Brak kluczy VAPID w Vercel.");
        return;
      }
      setFeedback(
        data.sent && data.sent > 0
          ? `Wysłano testowy push na ${data.sent} urządzeń adminów${
              data.failed ? ` (błędów: ${data.failed})` : ""
            }.`
          : "Brak aktywnych urządzeń adminów — najpierw kliknij „Włącz powiadomienia”."
      );
    } catch {
      setError("Błąd podczas wysyłania testu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-10 rounded-[24px] border border-emerald-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#1a5f3c]">
              <i className="fas fa-bell"></i>
              Powiadomienia push na telefon
            </span>
            {status ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                Aktywne urządzenia adminów: {status.subscribedCount}
              </span>
            ) : null}
          </div>

          {status?.adminDevices && status.adminDevices.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {status.adminDevices.map((admin) => (
                <span
                  key={admin.email}
                  className={
                    admin.count > 0
                      ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                      : "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800"
                  }
                >
                  <i
                    className={`fas ${
                      admin.count > 0 ? "fa-check-circle" : "fa-circle-exclamation"
                    }`}
                  ></i>
                  <span>
                    {admin.email} ({admin.count})
                  </span>
                </span>
              ))}
            </div>
          ) : null}

          <p className="mt-2 text-sm text-slate-600">
            Otrzymuj natychmiastowe powiadomienia push o nowych rejestracjach, logowaniach,
            firmach i ofertach do akceptacji oraz zapytaniach o reklamę z <code>/kontakt</code>.
          </p>

          {isIosNonStandalone ? (
            <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <i className="fas fa-mobile-screen mr-1.5"></i>
              <strong>iPhone:</strong> kliknij ikonę <strong>Udostępnij</strong> w Safari →{" "}
              <strong>„Do ekranu początkowego”</strong>, otwórz ikonę WolneMoce i wtedy włącz powiadomienia.
            </p>
          ) : null}

          {status && status.migrationMissing ? (
            <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Brakuje tabeli subskrypcji Web Push. Skontaktuj się z osobą odpowiedzialną za wdrożenia.
            </p>
          ) : null}

          {status && !status.configured ? (
            <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Aby uruchomić push, dodaj w Vercel zmienne{" "}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> i <code>VAPID_PRIVATE_KEY</code>.
            </p>
          ) : null}

          {!isSupported ? (
            <p className="mt-2 text-xs text-slate-500">
              Ta przeglądarka nie obsługuje powiadomień Web Push.
            </p>
          ) : null}

          {feedback ? (
            <p className="mt-2 text-xs font-semibold text-[#1a5f3c]">{feedback}</p>
          ) : null}
          {error ? (
            <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {isSupported && status?.configured && !status.migrationMissing ? (
            isSubscribed ? (
              <>
                <button
                  type="button"
                  onClick={handleTestPush}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#1a5f3c] bg-white px-4 py-2.5 text-xs font-bold text-[#1a5f3c] transition hover:bg-emerald-50 disabled:opacity-60"
                >
                  <i className="fas fa-paper-plane"></i>
                  Wyślij testowy push
                </button>
                <button
                  type="button"
                  onClick={handleDisablePush}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-60"
                >
                  Wyłącz na tym urządzeniu
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleEnablePush}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1a5f3c] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#144a2f] disabled:opacity-60"
              >
                <i className="fas fa-bell"></i>
                {busy ? "Włączanie..." : "Włącz powiadomienia na tym telefonie"}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
