import {
  evaluateLegalPublicationGate,
  isKnownLegalLocale,
  LEGAL_DOCUMENTS_META,
  type LegalDocumentMetadata,
  type LegalLocale,
  type LegalPublicationDenyReason,
  type PrivacyPolicyDocument,
} from "../governance";
import {
  getTransitionalPrivacyPolicyDocument,
  type TransitionalPrivacyPolicyDocument,
} from "../transitionalPublicPolicies";
import { privacyPolicyDe } from "./de";
import { privacyPolicyEn } from "./en";
import { privacyPolicyEs } from "./es";
import { privacyPolicyFr } from "./fr";
import { privacyPolicyPl } from "./pl";
import { privacyPolicyUk } from "./uk";
import { privacyPolicyZh } from "./zh";

export const PRIVACY_POLICY_DOCUMENTS: Record<LegalLocale, PrivacyPolicyDocument> = {
  pl: privacyPolicyPl,
  en: privacyPolicyEn,
  de: privacyPolicyDe,
  uk: privacyPolicyUk,
  es: privacyPolicyEs,
  fr: privacyPolicyFr,
  zh: privacyPolicyZh,
};

export function getPrivacyPolicyDocument(locale: LegalLocale): PrivacyPolicyDocument {
  return PRIVACY_POLICY_DOCUMENTS[locale];
}

export type LegalPublicationResolveOptions = {
  meta?: Partial<LegalDocumentMetadata> | null;
  referenceDate?: string | Date;
};

export type ResolvedPublicPrivacyPolicy =
  | {
      mode: "approved";
      locale: LegalLocale;
      meta: LegalDocumentMetadata;
      effectiveDate: string;
      document: PrivacyPolicyDocument;
    }
  | {
      mode: "transitional";
      locale: LegalLocale;
      denyReason: LegalPublicationDenyReason;
      document: TransitionalPrivacyPolicyDocument;
    };

export function getPublishedPrivacyPolicyDocument(
  locale: unknown,
  options?: LegalPublicationResolveOptions
): PrivacyPolicyDocument | null {
  const meta = options && "meta" in options ? options.meta : LEGAL_DOCUMENTS_META.privacy;
  const gate = evaluateLegalPublicationGate(meta, locale, options?.referenceDate);
  if (!gate.publishable) {
    return null;
  }
  return PRIVACY_POLICY_DOCUMENTS[gate.locale];
}

export function resolvePublicPrivacyPolicy(
  locale: unknown,
  options?: LegalPublicationResolveOptions
): ResolvedPublicPrivacyPolicy {
  const meta = options && "meta" in options ? options.meta : LEGAL_DOCUMENTS_META.privacy;
  const gate = evaluateLegalPublicationGate(meta, locale, options?.referenceDate);
  if (gate.publishable && meta) {
    return {
      mode: "approved",
      locale: gate.locale,
      meta: meta as LegalDocumentMetadata,
      effectiveDate: gate.effectiveDate,
      document: PRIVACY_POLICY_DOCUMENTS[gate.locale],
    };
  }
  const safeLocale: LegalLocale = isKnownLegalLocale(locale) ? locale : "pl";
  return {
    mode: "transitional",
    locale: safeLocale,
    denyReason: gate.publishable ? "invalid_metadata" : gate.reason,
    document: getTransitionalPrivacyPolicyDocument(safeLocale),
  };
}
