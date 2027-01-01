import {
  evaluateLegalPublicationGate,
  isKnownLegalLocale,
  LEGAL_DOCUMENTS_META,
  type CookiePolicyDocument,
  type LegalDocumentMetadata,
  type LegalLocale,
  type LegalPublicationDenyReason,
} from "../governance";
import {
  getTransitionalCookiePolicyDocument,
  type TransitionalCookiePolicyDocument,
} from "../transitionalPublicPolicies";
import { cookiePolicyDe } from "./de";
import { cookiePolicyEn } from "./en";
import { cookiePolicyEs } from "./es";
import { cookiePolicyFr } from "./fr";
import { cookiePolicyPl } from "./pl";
import { cookiePolicyUk } from "./uk";
import { cookiePolicyZh } from "./zh";

export const COOKIE_POLICY_DOCUMENTS: Record<LegalLocale, CookiePolicyDocument> = {
  pl: cookiePolicyPl,
  en: cookiePolicyEn,
  de: cookiePolicyDe,
  uk: cookiePolicyUk,
  es: cookiePolicyEs,
  fr: cookiePolicyFr,
  zh: cookiePolicyZh,
};

export function getCookiePolicyDocument(locale: LegalLocale): CookiePolicyDocument {
  return COOKIE_POLICY_DOCUMENTS[locale];
}

export type LegalCookieResolveOptions = {
  meta?: Partial<LegalDocumentMetadata> | null;
  referenceDate?: string | Date;
};

export type ResolvedPublicCookiePolicy =
  | {
      mode: "approved";
      locale: LegalLocale;
      meta: LegalDocumentMetadata;
      effectiveDate: string;
      document: CookiePolicyDocument;
    }
  | {
      mode: "transitional";
      locale: LegalLocale;
      denyReason: LegalPublicationDenyReason;
      document: TransitionalCookiePolicyDocument;
    };

export function getPublishedCookiePolicyDocument(
  locale: unknown,
  options?: LegalCookieResolveOptions
): CookiePolicyDocument | null {
  const meta = options && "meta" in options ? options.meta : LEGAL_DOCUMENTS_META.cookies;
  const gate = evaluateLegalPublicationGate(meta, locale, options?.referenceDate);
  if (!gate.publishable) {
    return null;
  }
  return COOKIE_POLICY_DOCUMENTS[gate.locale];
}

export function resolvePublicCookiePolicy(
  locale: unknown,
  options?: LegalCookieResolveOptions
): ResolvedPublicCookiePolicy {
  const meta = options && "meta" in options ? options.meta : LEGAL_DOCUMENTS_META.cookies;
  const gate = evaluateLegalPublicationGate(meta, locale, options?.referenceDate);
  if (gate.publishable && meta) {
    return {
      mode: "approved",
      locale: gate.locale,
      meta: meta as LegalDocumentMetadata,
      effectiveDate: gate.effectiveDate,
      document: COOKIE_POLICY_DOCUMENTS[gate.locale],
    };
  }
  const safeLocale: LegalLocale = isKnownLegalLocale(locale) ? locale : "pl";
  return {
    mode: "transitional",
    locale: safeLocale,
    denyReason: gate.publishable ? "invalid_metadata" : gate.reason,
    document: getTransitionalCookiePolicyDocument(safeLocale),
  };
}
