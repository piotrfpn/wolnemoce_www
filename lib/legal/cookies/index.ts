import type { CookiePolicyDocument, LegalLocale } from "../governance";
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
