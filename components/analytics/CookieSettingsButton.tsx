"use client";

import { openCookieSettings } from "@/lib/analytics";
import type { Locale } from "@/lib/i18n/config";

const LABELS: Record<Locale, string> = {
  pl: "Ustawienia cookies",
  en: "Cookie settings",
  de: "Cookie-Einstellungen",
  es: "Configurar cookies",
  fr: "Paramètres cookies",
  uk: "Налаштування cookies",
  zh: "Cookie 设置",
};

const ARIA_LABELS: Record<Locale, string> = {
  pl: "Otwórz ustawienia zgód na pliki cookies",
  en: "Open cookie consent settings",
  de: "Cookie-Einwilligungseinstellungen öffnen",
  es: "Abrir la configuración de consentimiento de cookies",
  fr: "Ouvrir les paramètres de consentement aux cookies",
  uk: "Відкрити налаштування згоди на файли cookies",
  zh: "打开 Cookie 同意设置",
};

export default function CookieSettingsButton({
  locale = "pl",
  className = "cursor-pointer border-0 bg-transparent p-0 text-sm text-white/40 transition hover:text-white",
}: {
  locale?: Locale;
  className?: string;
}) {
  const label = LABELS[locale] ?? LABELS.pl;
  const ariaLabel = ARIA_LABELS[locale] ?? ARIA_LABELS.pl;

  return (
    <button
      type="button"
      onClick={openCookieSettings}
      aria-label={ariaLabel}
      className={className}
    >
      {label}
    </button>
  );
}
