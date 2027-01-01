import type { LegalLocale, PrivacyPolicyDocument } from "../governance";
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
