"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  consentRequiresFreshActivationApproval,
  notifyConsentChanged,
  OPEN_COOKIE_SETTINGS_EVENT,
  readCookieConsent,
  resolveCrossTabConsentUpdate,
  saveCookieConsent,
  scheduleConsentExpiration,
  serializeCookieConsent,
  shouldPreserveOpenBannerOnRevalidate,
  syncConsentRuntime,
  type CookieConsent,
} from "@/lib/analytics";
import {
  defaultLocale,
  getLocalizedPath,
  isSupportedLocale,
  type Locale,
} from "@/lib/i18n/config";
import { captureUtmFromCurrentUrl } from "@/lib/utm";

type AnalyticsAndConsentProps = {
  locale?: Locale;
};

type BannerCopy = {
  title: string;
  descriptionBoth: string;
  descriptionGaOnly: string;
  descriptionMetaOnly: string;
  descriptionInactive: string;
  policyLink: string;
  acceptAll: string;
  necessaryOnly: string;
  customize: string;
  savePreferences: string;
  necessaryLabel: string;
  necessaryDesc: string;
  analyticsLabel: string;
  analyticsDescActive: string;
  analyticsDescInactive: string;
  marketingLabel: string;
  marketingDescActive: string;
  marketingDescInactive: string;
  saveError: string;
};

const BANNER_COPY: Record<Locale, BannerCopy> = {
  pl: {
    title: "Pliki cookies i prywatność",
    descriptionBoth:
      "Używamy niezbędnych cookies do działania portalu oraz — wyłącznie za Twoją zgodą — opcjonalnych cookies analitycznych (Google Analytics 4) i marketingowych (własna atrybucja kampanii UTM oraz Meta Pixel).",
    descriptionGaOnly:
      "Używamy niezbędnych cookies do działania portalu oraz — wyłącznie za Twoją zgodą — opcjonalnych cookies analitycznych (Google Analytics 4) i własnej atrybucji kampanii (UTM). Zewnętrzne narzędzie Meta Pixel jest obecnie nieaktywne.",
    descriptionMetaOnly:
      "Używamy niezbędnych cookies do działania portalu oraz — wyłącznie za Twoją zgodą — opcjonalnej atrybucji kampanii (UTM) i Meta Pixel. Narzędzie analityczne Google Analytics 4 jest obecnie nieaktywne.",
    descriptionInactive:
      "Używamy niezbędnych cookies do działania portalu oraz — wyłącznie za Twoją zgodą — własnej atrybucji źródła kampanii (UTM). Zewnętrzne narzędzia Google Analytics 4 i Meta Pixel są obecnie nieaktywne i mogą być uruchamiane dopiero po ich włączeniu oraz wyrażeniu nowej zgody.",
    policyLink: "Polityka cookies",
    acceptAll: "Akceptuj wszystkie",
    necessaryOnly: "Tylko niezbędne",
    customize: "Ustawienia",
    savePreferences: "Zapisz wybór",
    necessaryLabel: "Niezbędne",
    necessaryDesc:
      "Wymagane do logowania, bezpieczeństwa i działania formularzy (zawsze aktywne).",
    analyticsLabel: "Analityczne (GA4)",
    analyticsDescActive:
      "Uruchamiane wyłącznie po wyrażeniu zgody — pomagają mierzyć ruch i ulepszać portal.",
    analyticsDescInactive:
      "Obecnie nieaktywne. Po włączeniu i wyrażeniu zgody pomagają mierzyć ruch i ulepszać portal.",
    marketingLabel: "Marketingowe (UTM / Meta Pixel)",
    marketingDescActive:
      "Wyłącznie za Twoją zgodą: własna atrybucja źródła kampanii (UTM) oraz Meta Pixel do pomiaru skuteczności kampanii na Facebooku i Instagramie.",
    marketingDescInactive:
      "Wyłącznie za Twoją zgodą: własna atrybucja źródła kampanii (UTM) przy pozyskiwaniu kont. Zewnętrzny Meta Pixel jest obecnie nieaktywny i nie zbiera danych.",
    saveError:
      "Nie udało się zapisać ustawień cookies w przeglądarce (np. z powodu blokady plików cookies). Opcjonalne narzędzia pozostają wyłączone w tej karcie.",
  },
  en: {
    title: "Cookies & privacy",
    descriptionBoth:
      "We use essential cookies to run the portal and — strictly with your consent — optional analytics (Google Analytics 4) and marketing tools (first-party UTM campaign attribution and Meta Pixel).",
    descriptionGaOnly:
      "We use essential cookies to run the portal and — strictly with your consent — optional analytics (Google Analytics 4) and first-party UTM campaign attribution. External Meta Pixel is currently inactive.",
    descriptionMetaOnly:
      "We use essential cookies to run the portal and — strictly with your consent — optional first-party UTM campaign attribution and Meta Pixel. Google Analytics 4 is currently inactive.",
    descriptionInactive:
      "We use essential cookies to run the portal and — strictly with your consent — optional first-party campaign attribution (UTM). External Google Analytics 4 and Meta Pixel are currently inactive and can only run once enabled and with fresh consent.",
    policyLink: "Cookie Policy",
    acceptAll: "Accept all",
    necessaryOnly: "Necessary only",
    customize: "Settings",
    savePreferences: "Save preferences",
    necessaryLabel: "Necessary",
    necessaryDesc:
      "Required for login, security and core forms (always active).",
    analyticsLabel: "Analytics (GA4)",
    analyticsDescActive:
      "Loaded only with your consent — helps measure traffic and improve the portal.",
    analyticsDescInactive:
      "Currently inactive. Once enabled and consented to, helps measure traffic and improve the portal.",
    marketingLabel: "Marketing (UTM / Meta Pixel)",
    marketingDescActive:
      "Only with your consent: first-party campaign attribution (UTM) and Meta Pixel to measure Facebook and Instagram campaign effectiveness.",
    marketingDescInactive:
      "Only with your consent: first-party campaign source attribution (UTM). External Meta Pixel is currently inactive and does not collect data.",
    saveError:
      "Could not save your cookie preferences in this browser (for example, because cookies are blocked). Optional tools remain disabled in this tab.",
  },
  de: {
    title: "Cookies & Datenschutz",
    descriptionBoth:
      "Wir verwenden notwendige Cookies für den Betrieb des Portals sowie — ausschließlich mit Ihrer Zustimmung — optionale Analyse- (Google Analytics 4) und Marketing-Technologien (eigene UTM-Kampagnenattribution und Meta Pixel).",
    descriptionGaOnly:
      "Wir verwenden notwendige Cookies für den Betrieb des Portals sowie — ausschließlich mit Ihrer Zustimmung — optionale Analyse-Cookies (Google Analytics 4) und eigene UTM-Kampagnenattribution. Das externe Meta Pixel ist derzeit inaktiv.",
    descriptionMetaOnly:
      "Wir verwenden notwendige Cookies für den Betrieb des Portals sowie — ausschließlich mit Ihrer Zustimmung — eigene UTM-Kampagnenattribution und Meta Pixel. Google Analytics 4 ist derzeit inaktiv.",
    descriptionInactive:
      "Wir verwenden notwendige Cookies für den Betrieb des Portals sowie — ausschließlich mit Ihrer Zustimmung — optionale eigene Kampagnenattribution (UTM). Externe Tools (Google Analytics 4 und Meta Pixel) sind derzeit inaktiv und werden erst nach Aktivierung und neuer Zustimmung geladen.",
    policyLink: "Cookie-Richtlinie",
    acceptAll: "Alle akzeptieren",
    necessaryOnly: "Nur notwendige",
    customize: "Einstellungen",
    savePreferences: "Auswahl speichern",
    necessaryLabel: "Notwendig",
    necessaryDesc:
      "Erforderlich für Anmeldung, Sicherheit und Formulare (immer aktiv).",
    analyticsLabel: "Analyse (GA4)",
    analyticsDescActive:
      "Werden nur mit Ihrer Zustimmung geladen — helfen uns, den Traffic zu messen und das Portal zu verbessern.",
    analyticsDescInactive:
      "Derzeit inaktiv. Nach Aktivierung und Zustimmung helfen sie, den Traffic zu messen und das Portal zu verbessern.",
    marketingLabel: "Marketing (UTM / Meta Pixel)",
    marketingDescActive:
      "Nur mit Ihrer Zustimmung: eigene Kampagnenattribution (UTM) sowie Meta Pixel zur Messung von Facebook- und Instagram-Kampagnen.",
    marketingDescInactive:
      "Nur mit Ihrer Zustimmung: eigene Kampagnenquellen-Attribution (UTM). Das externe Meta Pixel ist derzeit inaktiv und erhebt keine Daten.",
    saveError:
      "Ihre Cookie-Einstellungen konnten in diesem Browser nicht gespeichert werden (z. B. weil Cookies blockiert sind). Optionale Tools bleiben in diesem Tab deaktiviert.",
  },
  es: {
    title: "Cookies y privacidad",
    descriptionBoth:
      "Utilizamos cookies necesarias para el funcionamiento del portal y — únicamente con su consentimiento — cookies analíticas opcionales (Google Analytics 4) y de marketing (atribución propia de campañas UTM y Meta Pixel).",
    descriptionGaOnly:
      "Utilizamos cookies necesarias para el funcionamiento del portal y — únicamente con su consentimiento — cookies analíticas opcionales (Google Analytics 4) y atribución propia de campañas (UTM). La herramienta externa Meta Pixel está actualmente inactiva.",
    descriptionMetaOnly:
      "Utilizamos cookies necesarias para el funcionamiento del portal y — únicamente con su consentimiento — atribución propia de campañas (UTM) y Meta Pixel. Google Analytics 4 está actualmente inactivo.",
    descriptionInactive:
      "Utilizamos cookies necesarias para el funcionamiento del portal y — únicamente con su consentimiento — atribución propia de campañas (UTM). Las herramientas externas Google Analytics 4 y Meta Pixel están actualmente inactivas y solo se cargarán tras activarse y con nuevo consentimiento.",
    policyLink: "Política de cookies",
    acceptAll: "Aceptar todas",
    necessaryOnly: "Solo necesarias",
    customize: "Configurar",
    savePreferences: "Guardar selección",
    necessaryLabel: "Necesarias",
    necessaryDesc:
      "Imprescindibles para el inicio de sesión, seguridad y formularios.",
    analyticsLabel: "Analíticas (GA4)",
    analyticsDescActive:
      "Solo se cargan con su consentimiento — ayudan a medir el tráfico y mejorar el portal.",
    analyticsDescInactive:
      "Actualmente inactivas. Una vez activadas y con su consentimiento, ayudan a medir el tráfico y mejorar el portal.",
    marketingLabel: "Marketing (UTM / Meta Pixel)",
    marketingDescActive:
      "Solo con su consentimiento: atribución propia del origen de campaña (UTM) y Meta Pixel para medir campañas en Facebook e Instagram.",
    marketingDescInactive:
      "Solo con su consentimiento: atribución propia del origen de campaña (UTM). El Meta Pixel externo está actualmente inactivo y no recopila datos.",
    saveError:
      "No se pudieron guardar sus preferencias de cookies en este navegador (por ejemplo, porque las cookies están bloqueadas). Las herramientas opcionales permanecen desactivadas en esta pestaña.",
  },
  fr: {
    title: "Cookies et confidentialité",
    descriptionBoth:
      "Nous utilisons des cookies nécessaires au fonctionnement du portail et — uniquement avec votre accord — des outils analytiques optionnels (Google Analytics 4) et marketing (attribution interne de campagnes UTM et Meta Pixel).",
    descriptionGaOnly:
      "Nous utilisons des cookies nécessaires au fonctionnement du portail et — uniquement avec votre accord — des cookies analytiques (Google Analytics 4) et l’attribution interne de campagnes (UTM). L’outil externe Meta Pixel est actuellement inactif.",
    descriptionMetaOnly:
      "Nous utilisons des cookies nécessaires au fonctionnement du portail et — uniquement avec votre accord — l’attribution interne de campagnes (UTM) et Meta Pixel. Google Analytics 4 est actuellement inactif.",
    descriptionInactive:
      "Nous utilisons des cookies nécessaires au fonctionnement du portail et — uniquement avec votre accord — l’attribution interne des campagnes (UTM). Les outils externes Google Analytics 4 et Meta Pixel sont actuellement inactifs et ne peuvent être chargés qu’après activation et nouvel accord.",
    policyLink: "Politique cookies",
    acceptAll: "Tout accepter",
    necessaryOnly: "Nécessaires uniquement",
    customize: "Paramètres",
    savePreferences: "Enregistrer",
    necessaryLabel: "Nécessaires",
    necessaryDesc:
      "Indispensables à la connexion, la sécurité et aux formulaires.",
    analyticsLabel: "Analytiques (GA4)",
    analyticsDescActive:
      "Chargés uniquement avec votre accord — aident à mesurer l’audience et améliorer le portail.",
    analyticsDescInactive:
      "Actuellement inactifs. Après activation et accord, ils aident à mesurer l’audience et améliorer le portail.",
    marketingLabel: "Marketing (UTM / Meta Pixel)",
    marketingDescActive:
      "Uniquement avec votre accord : attribution interne de la source de campagne (UTM) et Meta Pixel pour mesurer les campagnes Facebook et Instagram.",
    marketingDescInactive:
      "Uniquement avec votre accord : attribution interne de la source de campagne (UTM). L’outil externe Meta Pixel est actuellement inactif et ne collecte aucune donnée.",
    saveError:
      "Impossible d’enregistrer vos préférences de cookies dans ce navigateur (par exemple, si les cookies sont bloqués). Les outils optionnels restent désactivés dans cet onglet.",
  },
  uk: {
    title: "Cookies та конфіденційність",
    descriptionBoth:
      "Ми використовуємо необхідні cookies для роботи порталу та — виключно за вашою згодою — опціональні аналітичні (Google Analytics 4) і маркетингові інструменти (власна атрибуція кампаній UTM та Meta Pixel).",
    descriptionGaOnly:
      "Ми використовуємо необхідні cookies для роботи порталу та — виключно за вашою згодою — опціональні аналітичні cookies (Google Analytics 4) і власну атрибуцію кампаній (UTM). Зовнішній Meta Pixel наразі неактивний.",
    descriptionMetaOnly:
      "Ми використовуємо необхідні cookies для роботи порталу та — виключно за вашою згодою — власну атрибуцію кампаній (UTM) та Meta Pixel. Google Analytics 4 наразі неактивний.",
    descriptionInactive:
      "Ми використовуємо необхідні cookies для роботи порталу та — виключно за вашою згодою — власну атрибуцію джерела кампаній (UTM). Зовнішні інструменти Google Analytics 4 та Meta Pixel наразі неактивні й можуть запускатися лише після їх увімкнення та вашої нової згоди.",
    policyLink: "Політика cookies",
    acceptAll: "Прийняти всі",
    necessaryOnly: "Лише необхідні",
    customize: "Налаштування",
    savePreferences: "Зберегти вибір",
    necessaryLabel: "Необхідні",
    necessaryDesc:
      "Потрібні для входу, безпеки та роботи форм (завжди активні).",
    analyticsLabel: "Аналітичні (GA4)",
    analyticsDescActive:
      "Завантажуються лише за вашою згодою — допомагають вимірювати трафік і покращувати портал.",
    analyticsDescInactive:
      "Наразі неактивні. Після увімкнення та вашої згоди допомагають вимірювати трафік і покращувати портал.",
    marketingLabel: "Маркетингові (UTM / Meta Pixel)",
    marketingDescActive:
      "Лише за вашою згодою: власна атрибуція джерела кампанії (UTM) та Meta Pixel для оцінки ефективності кампаній у Facebook і Instagram.",
    marketingDescInactive:
      "Лише за вашою згодою: власна атрибуція джерела кампанії (UTM). Зовнішній Meta Pixel наразі неактивний і не збирає дані.",
    saveError:
      "Не вдалося зберегти налаштування cookies у цьому браузері (наприклад, через блокування cookies). Опціональні інструменти залишаються вимкненими в цій вкладці.",
  },
  zh: {
    title: "Cookie 与隐私设置",
    descriptionBoth:
      "我们使用必要的 Cookie 以保障平台正常运行，并仅在征得您明确同意后启用可选的分析工具（Google Analytics 4）和营销工具（自有 UTM 推广归因与 Meta Pixel）。",
    descriptionGaOnly:
      "我们使用必要的 Cookie 以保障平台正常运行，并仅在征得您明确同意后启用可选的分析工具（Google Analytics 4）及自有 UTM 推广归因。外部 Meta Pixel 目前未启用。",
    descriptionMetaOnly:
      "我们使用必要的 Cookie 以保障平台正常运行，并仅在征得您明确同意后启用可选的自有 UTM 推广归因与 Meta Pixel。Google Analytics 4 目前未启用。",
    descriptionInactive:
      "我们使用必要的 Cookie 以保障平台正常运行，并仅在征得您明确同意后启用自有推广来源归因（UTM）。外部工具 Google Analytics 4 和 Meta Pixel 目前均未启用，仅在启用并征得您重新同意后才会运行。",
    policyLink: "Cookie 政策",
    acceptAll: "全部接受",
    necessaryOnly: "仅必要",
    customize: "自定义设置",
    savePreferences: "保存选择",
    necessaryLabel: "必要 Cookie",
    necessaryDesc: "用于登录、安全防护和表单功能（始终启用）。",
    analyticsLabel: "分析 Cookie (GA4)",
    analyticsDescActive:
      "仅在您同意后加载 — 帮助我们分析访问流量并优化平台体验。",
    analyticsDescInactive:
      "目前未启用。启用并征得您同意后，用于分析访问流量并优化平台体验。",
    marketingLabel: "营销 Cookie (UTM / Meta Pixel)",
    marketingDescActive:
      "仅在您同意后启用：自有推广来源归因（UTM）及 Meta Pixel，用于衡量社交媒体推广效果。",
    marketingDescInactive:
      "仅在您同意后启用：用于记录账号注册来源的自有推广归因（UTM）。外部 Meta Pixel 目前未启用且不收集数据。",
    saveError:
      "无法在此浏览器中保存您的 Cookie 偏好设置（例如由于 Cookie 被阻止）。可选工具在本标签页中仍保持停用状态。",
  },
};

function getBannerDescription(
  copy: BannerCopy,
  hasGaConfigured: boolean,
  hasMetaConfigured: boolean
): string {
  if (hasGaConfigured && hasMetaConfigured) {
    return copy.descriptionBoth;
  }
  if (hasGaConfigured) {
    return copy.descriptionGaOnly;
  }
  if (hasMetaConfigured) {
    return copy.descriptionMetaOnly;
  }
  return copy.descriptionInactive;
}

const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ""
).trim();
const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").trim();
const PANEL_LOCALE_COOKIE_NAME = "wm_locale";

function readClientLocaleCookie(): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const match = (document.cookie ?? "")
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${PANEL_LOCALE_COOKIE_NAME}=`));
    if (!match) return null;
    const raw = decodeURIComponent(
      match.slice(PANEL_LOCALE_COOKIE_NAME.length + 1)
    ).trim();
    return isSupportedLocale(raw) ? raw : null;
  } catch {
    return null;
  }
}

export default function AnalyticsAndConsent({
  locale,
}: AnalyticsAndConsentProps) {
  const [resolvedLocale, setResolvedLocale] = useState<Locale>(
    locale ?? defaultLocale
  );
  const [isBannerOpen, setIsBannerOpen] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [hasSaveError, setHasSaveError] = useState(false);
  // Strict opt-in: optional categories are unchecked by default.
  const [analyticsChecked, setAnalyticsChecked] = useState(false);
  const [marketingChecked, setMarketingChecked] = useState(false);

  const cancelExpiryTimerRef = useRef<(() => void) | null>(null);
  const failedSavePendingRef = useRef(false);
  const isBannerOpenRef = useRef(false);
  const lastObservedConsentKeyRef = useRef<string | null>(null);
  const hasMountedRef = useRef(false);

  const setBannerOpenState = useCallback((open: boolean) => {
    isBannerOpenRef.current = open;
    setIsBannerOpen(open);
  }, []);

  const hasGaConfigured = Boolean(GA_MEASUREMENT_ID);
  const hasMetaConfigured = Boolean(META_PIXEL_ID);

  const clearExpiryTimer = useCallback(() => {
    if (cancelExpiryTimerRef.current) {
      cancelExpiryTimerRef.current();
      cancelExpiryTimerRef.current = null;
    }
  }, []);

  const syncRuntimeWithConsent = useCallback(
    (nextConsent: CookieConsent | null) => {
      return syncConsentRuntime(nextConsent, {
        gaMeasurementId: GA_MEASUREMENT_ID,
        metaPixelId: META_PIXEL_ID,
      });
    },
    []
  );

  const applyEffectiveConsent = useCallback(
    (current: CookieConsent | null, preserveError = false) => {
      clearExpiryTimer();
      lastObservedConsentKeyRef.current = current
        ? serializeCookieConsent(current)
        : null;
      if (!preserveError) {
        setHasSaveError(false);
      }

      if (!current) {
        setAnalyticsChecked(false);
        setMarketingChecked(false);
        setShowCustomize(false);
        setBannerOpenState(true);
        syncRuntimeWithConsent(null);
        notifyConsentChanged();
        return;
      }

      const freshChecks = consentRequiresFreshActivationApproval(current, {
        gaMeasurementId: GA_MEASUREMENT_ID,
        metaPixelId: META_PIXEL_ID,
      });

      if (freshChecks.analytics || freshChecks.marketing) {
        // Provider was activated after consent was collected while inactive -> require fresh choice.
        setAnalyticsChecked(
          freshChecks.analytics ? false : current.analytics
        );
        setMarketingChecked(
          freshChecks.marketing ? false : current.marketing
        );
        setShowCustomize(false);
        setBannerOpenState(true);
        syncRuntimeWithConsent(current);
        return;
      }

      setAnalyticsChecked(current.analytics);
      setMarketingChecked(current.marketing);
      setBannerOpenState(false);
      setShowCustomize(false);
      syncRuntimeWithConsent(current);
      if (current.marketing) {
        captureUtmFromCurrentUrl();
      }
      notifyConsentChanged();

      cancelExpiryTimerRef.current = scheduleConsentExpiration(
        current.expiresAt,
        () => {
          applyEffectiveConsent(readCookieConsent());
        }
      );
    },
    [clearExpiryTimer, setBannerOpenState, syncRuntimeWithConsent]
  );

  const revalidateConsent = useCallback(
    (fromLifecycleEvent = false) => {
      const latest = readCookieConsent();
      if (failedSavePendingRef.current) {
        // Do not dismiss the error banner or silently trust a stale pre-failure cookie.
        setHasSaveError(true);
        setBannerOpenState(true);
        syncRuntimeWithConsent(null);
        return;
      }
      if (
        fromLifecycleEvent &&
        hasMountedRef.current &&
        shouldPreserveOpenBannerOnRevalidate({
          isBannerOpen: isBannerOpenRef.current,
          previousConsentKey: lastObservedConsentKeyRef.current,
          latestConsent: latest,
          hasFailedSavePending: failedSavePendingRef.current,
        })
      ) {
        // UX guard: persisted consent has not changed while user has settings open.
        // Keep dialog open and preserve unsaved checkbox choices.
        syncRuntimeWithConsent(latest);
        return;
      }
      hasMountedRef.current = true;
      applyEffectiveConsent(latest);
    },
    [applyEffectiveConsent, setBannerOpenState, syncRuntimeWithConsent]
  );

  useEffect(() => {
    if (locale) {
      setResolvedLocale(locale);
    } else {
      const fromCookie = readClientLocaleCookie();
      if (fromCookie) {
        setResolvedLocale(fromCookie);
      }
    }
  }, [locale]);

  useEffect(() => {
    revalidateConsent();

    function handleOpenSettings() {
      if (!locale) {
        const fromCookie = readClientLocaleCookie();
        if (fromCookie) {
          setResolvedLocale(fromCookie);
        }
      }
      const current = readCookieConsent();
      const freshChecks = consentRequiresFreshActivationApproval(current, {
        gaMeasurementId: GA_MEASUREMENT_ID,
        metaPixelId: META_PIXEL_ID,
      });
      setHasSaveError(false);
      setAnalyticsChecked(
        current && !freshChecks.analytics ? current.analytics : false
      );
      setMarketingChecked(
        current && !freshChecks.marketing ? current.marketing : false
      );
      setShowCustomize(true);
      setBannerOpenState(true);
    }

    function handleStorageSync(event: StorageEvent) {
      const outcome = resolveCrossTabConsentUpdate(event);
      if (outcome.ignored) {
        return;
      }
      if (!outcome.consent) {
        applyEffectiveConsent(null, failedSavePendingRef.current);
        return;
      }
      failedSavePendingRef.current = false;
      applyEffectiveConsent(outcome.consent);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        revalidateConsent(true);
      }
    }

    function handleFocus() {
      revalidateConsent(true);
    }

    function handlePageShow() {
      revalidateConsent(true);
    }

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    window.addEventListener("storage", handleStorageSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      clearExpiryTimer();
      window.removeEventListener(
        OPEN_COOKIE_SETTINGS_EVENT,
        handleOpenSettings
      );
      window.removeEventListener("storage", handleStorageSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [
    applyEffectiveConsent,
    clearExpiryTimer,
    locale,
    revalidateConsent,
    setBannerOpenState,
  ]);

  function applyUserSelection(next: { analytics: boolean; marketing: boolean }) {
    const result = saveCookieConsent({
      analytics: next.analytics,
      marketing: next.marketing,
      analyticsProviderActive: hasGaConfigured,
      marketingProviderActive: hasMetaConfigured,
    });

    if (!result.persisted || !result.consent) {
      // Do not falsely close banner or start optional scripts when persistence failed.
      clearExpiryTimer();
      failedSavePendingRef.current = true;
      setHasSaveError(true);
      setAnalyticsChecked(false);
      setMarketingChecked(false);
      setBannerOpenState(true);
      syncRuntimeWithConsent(null);
      return;
    }

    failedSavePendingRef.current = false;
    applyEffectiveConsent(result.consent);
  }

  function handleAcceptAll() {
    applyUserSelection({ analytics: true, marketing: true });
  }

  function handleNecessaryOnly() {
    applyUserSelection({ analytics: false, marketing: false });
  }

  function handleSaveCustom() {
    applyUserSelection({
      analytics: analyticsChecked,
      marketing: marketingChecked,
    });
  }

  const copy = BANNER_COPY[resolvedLocale] ?? BANNER_COPY.pl;

  if (!isBannerOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label={copy.title}
      className="fixed bottom-4 left-4 right-4 z-[90] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl md:p-6"
    >
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            {copy.title}
          </h2>
          <p className="mt-1.5 text-xs leading-5 text-slate-600 sm:text-sm">
            {getBannerDescription(copy, hasGaConfigured, hasMetaConfigured)}{" "}
            <Link
              href={getLocalizedPath("/polityka-cookies", resolvedLocale)}
              className="font-semibold text-[#1a5f3c] underline underline-offset-2"
            >
              {copy.policyLink}
            </Link>
          </p>
        </div>

        {hasSaveError ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900"
          >
            {copy.saveError}
          </div>
        ) : null}

        {showCustomize ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked
                disabled
                className="mt-0.5 h-4 w-4 rounded accent-[#1a5f3c]"
              />
              <span>
                <strong className="block text-slate-900">
                  {copy.necessaryLabel}
                </strong>
                <span className="text-slate-600">{copy.necessaryDesc}</span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={analyticsChecked}
                onChange={(event) => setAnalyticsChecked(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#1a5f3c]"
              />
              <span>
                <strong className="block text-slate-900">
                  {copy.analyticsLabel}
                </strong>
                <span className="text-slate-600">
                  {hasGaConfigured
                    ? copy.analyticsDescActive
                    : copy.analyticsDescInactive}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={marketingChecked}
                onChange={(event) => setMarketingChecked(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#1a5f3c]"
              />
              <span>
                <strong className="block text-slate-900">
                  {copy.marketingLabel}
                </strong>
                <span className="text-slate-600">
                  {hasMetaConfigured
                    ? copy.marketingDescActive
                    : copy.marketingDescInactive}
                </span>
              </span>
            </label>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {!showCustomize ? (
            <button
              type="button"
              onClick={() => setShowCustomize(true)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              {copy.customize}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveCustom}
              className="rounded-xl border border-[#1a5f3c] bg-white px-4 py-2.5 text-xs font-bold text-[#1a5f3c] transition hover:bg-emerald-50"
            >
              {copy.savePreferences}
            </button>
          )}

          <button
            type="button"
            onClick={handleNecessaryOnly}
            className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
          >
            {copy.necessaryOnly}
          </button>

          <button
            type="button"
            onClick={handleAcceptAll}
            className="rounded-xl bg-[#1a5f3c] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#144a2f]"
          >
            {copy.acceptAll}
          </button>
        </div>
      </div>
    </div>
  );
}
