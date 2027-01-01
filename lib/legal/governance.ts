import type { Locale } from "../i18n/config";

export type LegalLocale = Locale;

export const LEGAL_LOCALES: readonly LegalLocale[] = [
  "pl",
  "en",
  "de",
  "uk",
  "es",
  "fr",
  "zh",
] as const;

export type LegalApprovalStatus = "draft_pending_review" | "approved";

export type LegalTranslationStatus =
  | "source"
  | "ai_draft_pending_review"
  | "verified";

export type LegalDocumentMetadata = {
  documentId: string;
  version: string;
  sourceLocale: "pl";
  effectiveDate: string | null;
  approvalStatus: LegalApprovalStatus;
  translationStatus: Record<LegalLocale, LegalTranslationStatus>;
};

export const LEGAL_CONTROLLER = {
  legalName: "PFConsulting Piotr Fiszer",
  brand: "WolneMoce",
  address: "ul. Promienista 114, 60-142 Poznań, Polska",
  nip: "7792017326",
  email: "kontakt@wolnemoce.com",
  phone: "+48 604 904 150",
  domain: "https://www.wolnemoce.com",
} as const;

export const LEGAL_TECHNICAL_CONSTANTS = {
  consentSchemaVersion: 3,
  utmEnvelopeVersion: 2,
  consentRetentionDays: 180,
  utmMaxRetentionDays: 30,
  localeRetentionDays: 365,
} as const;

const DRAFT_TRANSLATION_STATUS: Record<LegalLocale, LegalTranslationStatus> = {
  pl: "source",
  en: "ai_draft_pending_review",
  de: "ai_draft_pending_review",
  uk: "ai_draft_pending_review",
  es: "ai_draft_pending_review",
  fr: "ai_draft_pending_review",
  zh: "ai_draft_pending_review",
};

export const LEGAL_DOCUMENTS_META: {
  privacy: LegalDocumentMetadata;
  cookies: LegalDocumentMetadata;
} = {
  privacy: {
    documentId: "wm-privacy-policy",
    version: "2.0.0-draft",
    sourceLocale: "pl",
    effectiveDate: null,
    approvalStatus: "draft_pending_review",
    translationStatus: { ...DRAFT_TRANSLATION_STATUS },
  },
  cookies: {
    documentId: "wm-cookie-policy",
    version: "2.0.0-draft",
    sourceLocale: "pl",
    effectiveDate: null,
    approvalStatus: "draft_pending_review",
    translationStatus: { ...DRAFT_TRANSLATION_STATUS },
  },
};

export const PRIVACY_SECTION_IDS = [
  "controller-and-contact",
  "scope-and-b2b-model",
  "data-subjects",
  "data-categories",
  "purposes-and-legal-bases",
  "production-requests-and-visibility",
  "company-projects",
  "utm-attribution-and-no-ad-profiling",
  "operational-logs-notifications-and-security",
  "recipients-and-providers",
  "international-transfers",
  "data-retention",
  "user-rights",
  "voluntariness-and-automated-decisions",
  "security-and-rfq-attachments",
  "changes-and-versioning",
] as const;

export type PrivacySectionId = (typeof PRIVACY_SECTION_IDS)[number];

export const COOKIES_SECTION_IDS = [
  "operator-and-contact",
  "definition-and-legal-framework",
  "technology-inventory",
  "consent-mechanism",
  "utm-attribution-contract",
  "external-tools-status",
  "supabase-auth-and-infrastructure",
  "managing-and-withdrawing-consent",
  "effects-of-disabling-storage",
  "changes-and-versioning",
] as const;

export type CookiesSectionId = (typeof COOKIES_SECTION_IDS)[number];

export const SOURCE_LANGUAGE_CLAUSE: Record<LegalLocale, string> = {
  pl: "Niniejszy dokument został opracowany w języku polskim i udostępniony również w innych wersjach językowych. Wersja polska stanowi wersję źródłową. W przypadku rozbieżności interpretacyjnych stanowi ona punkt odniesienia, z zastrzeżeniem bezwzględnie obowiązujących przepisów prawa oraz praw przysługujących użytkownikowi.",
  en: "This document has been prepared in Polish and is also available in other languages. The Polish version is the original source version. In the event of discrepancies in interpretation, it serves as the reference version, subject to mandatory applicable law and the rights afforded to users.",
  de: "Dieses Dokument wurde in polnischer Sprache erstellt und auch in anderen Sprachfassungen bereitgestellt. Die polnische Fassung ist die ursprüngliche Referenzfassung. Bei Auslegungsabweichungen dient sie als Bezugspunkt, vorbehaltlich zwingender gesetzlicher Vorschriften sowie der den Nutzern zustehenden Rechte.",
  uk: "Цей документ розроблено польською мовою та надано також іншими мовами. Польська версія є оригінальною вихідною версією. У разі розбіжностей у тлумаченні вона слугує орієнтиром, із дотриманням імперативних норм чинного законодавства та прав, що належать користувачеві.",
  es: "Este documento ha sido redactado en polaco y también se pone a disposición en otros idiomas. La versión polaca constituye la versión original de referencia. En caso de discrepancias interpretativas, servirá como punto de referencia, sin perjuicio de las normas imperativas aplicables y de los derechos reconocidos al usuario.",
  fr: "Le présent document a été rédigé en polonais et mis à disposition dans d’autres langues. La version polonaise constitue la version source d’origine. En cas de divergences d’interprétation, elle sert de référence, sous réserve des dispositions légales impératives applicables et des droits reconnus à l’utilisateur.",
  zh: "本文件以波兰语起草，同时提供其他语言版本。波兰语版本为原始参考文本。如在解释上存在差异，应以波兰语版本作为参考基准，但不得影响强制性适用法律及用户依法享有的权利。",
};

export type LegalUiLabels = {
  documentIdLabel: string;
  versionLabel: string;
  effectiveDateLabel: string;
  effectiveDatePending: string;
  sourceLanguageLabel: string;
  sourceLanguageValue: string;
  reviewStatusLabel: string;
  reviewStatusDraft: string;
  reviewStatusApproved: string;
  relatedPrivacyLink: string;
  relatedCookiesLink: string;
  cookieSettingsActionHint: string;
  tableHeaders: {
    name: string;
    purpose: string;
    category: string;
    storage: string;
    dataScope: string;
    retention: string;
    triggerCondition: string;
    removalCondition: string;
    provider: string;
  };
};

export const LEGAL_UI_LABELS: Record<LegalLocale, LegalUiLabels> = {
  pl: {
    documentIdLabel: "Identyfikator dokumentu",
    versionLabel: "Wersja",
    effectiveDateLabel: "Data obowiązywania",
    effectiveDatePending: "Do ustalenia przed publikacją",
    sourceLanguageLabel: "Wersja źródłowa",
    sourceLanguageValue: "Polski (PL)",
    reviewStatusLabel: "Status",
    reviewStatusDraft: "Projekt przed zatwierdzeniem release",
    reviewStatusApproved: "Zatwierdzony",
    relatedPrivacyLink: "Polityka prywatności",
    relatedCookiesLink: "Polityka cookies",
    cookieSettingsActionHint: "Otwórz panel zarządzania zgodami cookies:",
    tableHeaders: {
      name: "Nazwa / klucz",
      purpose: "Cel",
      category: "Kategoria",
      storage: "Rodzaj magazynu",
      dataScope: "Zakres danych",
      retention: "Czas przechowywania",
      triggerCondition: "Warunek uruchomienia",
      removalCondition: "Warunek usunięcia",
      provider: "Dostawca",
    },
  },
  en: {
    documentIdLabel: "Document ID",
    versionLabel: "Version",
    effectiveDateLabel: "Effective date",
    effectiveDatePending: "To be confirmed prior to publication",
    sourceLanguageLabel: "Source version",
    sourceLanguageValue: "Polish (PL)",
    reviewStatusLabel: "Status",
    reviewStatusDraft: "Draft pending release approval",
    reviewStatusApproved: "Approved",
    relatedPrivacyLink: "Privacy Policy",
    relatedCookiesLink: "Cookie Policy",
    cookieSettingsActionHint: "Open the cookie consent settings panel:",
    tableHeaders: {
      name: "Name / key",
      purpose: "Purpose",
      category: "Category",
      storage: "Storage type",
      dataScope: "Data scope",
      retention: "Retention period",
      triggerCondition: "Activation condition",
      removalCondition: "Removal condition",
      provider: "Provider",
    },
  },
  de: {
    documentIdLabel: "Dokument-ID",
    versionLabel: "Version",
    effectiveDateLabel: "Gültig ab",
    effectiveDatePending: "Vor Veröffentlichung festzulegen",
    sourceLanguageLabel: "Referenzfassung",
    sourceLanguageValue: "Polnisch (PL)",
    reviewStatusLabel: "Status",
    reviewStatusDraft: "Entwurf vor Release-Freigabe",
    reviewStatusApproved: "Freigegeben",
    relatedPrivacyLink: "Datenschutzerklärung",
    relatedCookiesLink: "Cookie-Richtlinie",
    cookieSettingsActionHint: "Einstellungsbereich für Cookie-Einwilligungen öffnen:",
    tableHeaders: {
      name: "Name / Schlüssel",
      purpose: "Zweck",
      category: "Kategorie",
      storage: "Speicherart",
      dataScope: "Datenumfang",
      retention: "Speicherdauer",
      triggerCondition: "Auslösebedingung",
      removalCondition: "Löschbedingung",
      provider: "Anbieter",
    },
  },
  uk: {
    documentIdLabel: "Ідентифікатор документа",
    versionLabel: "Версія",
    effectiveDateLabel: "Дата набрання чинності",
    effectiveDatePending: "Визначається перед публікацією",
    sourceLanguageLabel: "Вихідна версія",
    sourceLanguageValue: "Польська (PL)",
    reviewStatusLabel: "Статус",
    reviewStatusDraft: "Проєкт перед затвердженням релізу",
    reviewStatusApproved: "Затверджено",
    relatedPrivacyLink: "Політика конфіденційності",
    relatedCookiesLink: "Політика cookies",
    cookieSettingsActionHint: "Відкрити панель налаштувань згоди на cookies:",
    tableHeaders: {
      name: "Назва / ключ",
      purpose: "Мета",
      category: "Категорія",
      storage: "Тип сховища",
      dataScope: "Обсяг даних",
      retention: "Строк зберігання",
      triggerCondition: "Умова запуску",
      removalCondition: "Умова видалення",
      provider: "Постачальник",
    },
  },
  es: {
    documentIdLabel: "ID del documento",
    versionLabel: "Versión",
    effectiveDateLabel: "Fecha de entrada en vigor",
    effectiveDatePending: "Por definir antes de la publicación",
    sourceLanguageLabel: "Versión de origen",
    sourceLanguageValue: "Polaco (PL)",
    reviewStatusLabel: "Estado",
    reviewStatusDraft: "Borrador pendiente de aprobación de publicación",
    reviewStatusApproved: "Aprobado",
    relatedPrivacyLink: "Política de privacidad",
    relatedCookiesLink: "Política de cookies",
    cookieSettingsActionHint: "Abrir el panel de configuración de consentimiento de cookies:",
    tableHeaders: {
      name: "Nombre / clave",
      purpose: "Finalidad",
      category: "Categoría",
      storage: "Tipo de almacenamiento",
      dataScope: "Alcance de los datos",
      retention: "Plazo de conservación",
      triggerCondition: "Condición de activación",
      removalCondition: "Condición de eliminación",
      provider: "Proveedor",
    },
  },
  fr: {
    documentIdLabel: "Identifiant du document",
    versionLabel: "Version",
    effectiveDateLabel: "Date d’entrée en vigueur",
    effectiveDatePending: "À fixer avant publication",
    sourceLanguageLabel: "Version source",
    sourceLanguageValue: "Polonais (PL)",
    reviewStatusLabel: "Statut",
    reviewStatusDraft: "Projet en attente de validation de mise en ligne",
    reviewStatusApproved: "Approuvé",
    relatedPrivacyLink: "Politique de confidentialité",
    relatedCookiesLink: "Politique de cookies",
    cookieSettingsActionHint: "Ouvrir le panneau de gestion des consentements cookies :",
    tableHeaders: {
      name: "Nom / clé",
      purpose: "Finalité",
      category: "Catégorie",
      storage: "Type de stockage",
      dataScope: "Étendue des données",
      retention: "Durée de conservation",
      triggerCondition: "Condition d’activation",
      removalCondition: "Condition de suppression",
      provider: "Fournisseur",
    },
  },
  zh: {
    documentIdLabel: "文件编号",
    versionLabel: "版本",
    effectiveDateLabel: "生效日期",
    effectiveDatePending: "发布前确定",
    sourceLanguageLabel: "源语言版本",
    sourceLanguageValue: "波兰语 (PL)",
    reviewStatusLabel: "状态",
    reviewStatusDraft: "发布审批前草案",
    reviewStatusApproved: "已批准",
    relatedPrivacyLink: "隐私政策",
    relatedCookiesLink: "Cookie 政策",
    cookieSettingsActionHint: "打开 Cookie 同意管理面板：",
    tableHeaders: {
      name: "名称 / 键名",
      purpose: "用途",
      category: "类别",
      storage: "存储类型",
      dataScope: "数据范围",
      retention: "保存期限",
      triggerCondition: "触发条件",
      removalCondition: "删除条件",
      provider: "提供方",
    },
  },
};

export type LegalSection<TId extends string = string> = {
  id: TId;
  title: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  afterBulletsParagraphs?: readonly string[];
};

export type CookieInventoryRow = {
  name: string;
  purpose: string;
  category: string;
  storage: string;
  dataScope: string;
  retention: string;
  triggerCondition: string;
  removalCondition: string;
  provider: string;
};

export type PrivacyPolicyDocument = {
  locale: LegalLocale;
  sections: readonly LegalSection<PrivacySectionId>[];
};

export type CookiePolicyDocument = {
  locale: LegalLocale;
  inventory: readonly CookieInventoryRow[];
  sections: readonly LegalSection<CookiesSectionId>[];
};

export type LegalPublicationDenyReason =
  | "invalid_metadata"
  | "unknown_locale"
  | "unapproved_status"
  | "draft_or_invalid_version"
  | "missing_or_invalid_effective_date"
  | "invalid_reference_date"
  | "future_effective_date"
  | "unverified_translation";

export type LegalPublicationGateResult =
  | {
      publishable: true;
      locale: LegalLocale;
      effectiveDate: string;
      referenceDate: string;
    }
  | {
      publishable: false;
      reason: LegalPublicationDenyReason;
    };

const STRICT_ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const STRICT_STABLE_VERSION_PATTERN = /^[1-9]\d*\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function isStableLegalVersion(value: unknown): value is string {
  return typeof value === "string" && STRICT_STABLE_VERSION_PATTERN.test(value);
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInGregorianMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isGregorianLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/**
 * Parses a strict YYYY-MM-DD calendar date without allowing JS Date normalization
 * (e.g. rejects 2026-02-29, 2026-04-31, 2100-02-29, 2026-2-1, ISO timestamps).
 */
export function parseStrictIsoCalendarDate(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const match = STRICT_ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || year < 1970 || year > 9999) {
    return null;
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  const maxDay = daysInGregorianMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDay) {
    return null;
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null;
  }

  return value;
}

export function getUtcCalendarDateString(date: Date = new Date()): string | null {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return parseStrictIsoCalendarDate(`${year}-${month}-${day}`);
}

function resolveReferenceUtcDate(referenceDate?: string | Date): string | null {
  if (referenceDate === undefined) {
    return getUtcCalendarDateString(new Date());
  }
  if (referenceDate instanceof Date) {
    return getUtcCalendarDateString(referenceDate);
  }
  return parseStrictIsoCalendarDate(referenceDate);
}

export function isKnownLegalLocale(locale: unknown): locale is LegalLocale {
  return typeof locale === "string" && (LEGAL_LOCALES as readonly string[]).includes(locale);
}

/**
 * Central fail-closed Legal Publication Boundary (HF-R01).
 * A Release 3 legal document may be served publicly ONLY when all metadata,
 * approval status, non-draft version, strict non-future UTC effectiveDate, and
 * locale translation status conditions pass unambiguously.
 */
export function evaluateLegalPublicationGate(
  meta: Partial<LegalDocumentMetadata> | null | undefined,
  locale: unknown,
  referenceDate?: string | Date
): LegalPublicationGateResult {
  if (!isKnownLegalLocale(locale)) {
    return { publishable: false, reason: "unknown_locale" };
  }

  if (
    !meta ||
    typeof meta !== "object" ||
    typeof meta.documentId !== "string" ||
    meta.documentId.trim().length === 0 ||
    meta.sourceLocale !== "pl" ||
    !meta.translationStatus ||
    typeof meta.translationStatus !== "object"
  ) {
    return { publishable: false, reason: "invalid_metadata" };
  }

  if (meta.approvalStatus !== "approved") {
    return { publishable: false, reason: "unapproved_status" };
  }

  if (!isStableLegalVersion(meta.version)) {
    return { publishable: false, reason: "draft_or_invalid_version" };
  }

  const normalizedEffectiveDate = parseStrictIsoCalendarDate(meta.effectiveDate);
  if (!normalizedEffectiveDate) {
    return { publishable: false, reason: "missing_or_invalid_effective_date" };
  }

  const normalizedReferenceDate = resolveReferenceUtcDate(referenceDate);
  if (!normalizedReferenceDate) {
    return { publishable: false, reason: "invalid_reference_date" };
  }

  if (normalizedEffectiveDate > normalizedReferenceDate) {
    return { publishable: false, reason: "future_effective_date" };
  }

  const translationStatusMap = meta.translationStatus as Record<string, unknown>;
  const sourceStatus = Object.prototype.hasOwnProperty.call(
    translationStatusMap,
    meta.sourceLocale
  )
    ? translationStatusMap[meta.sourceLocale]
    : undefined;

  if (sourceStatus !== "source" && sourceStatus !== "verified") {
    return { publishable: false, reason: "unverified_translation" };
  }

  if (locale !== meta.sourceLocale) {
    const localeStatus = Object.prototype.hasOwnProperty.call(
      translationStatusMap,
      locale
    )
      ? translationStatusMap[locale]
      : undefined;

    if (localeStatus !== "verified") {
      return { publishable: false, reason: "unverified_translation" };
    }
  }

  return {
    publishable: true,
    locale,
    effectiveDate: normalizedEffectiveDate,
    referenceDate: normalizedReferenceDate,
  };
}

export function isLegalDocumentPublishable(
  meta: Partial<LegalDocumentMetadata> | null | undefined,
  locale: unknown,
  referenceDate?: string | Date
): boolean {
  return evaluateLegalPublicationGate(meta, locale, referenceDate).publishable;
}
