import { cookies } from "next/headers";
import { defaultLocale, isSupportedLocale, type Locale } from "./config";

export const panelLocaleCookieName = "wm_locale";

export async function getPanelLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(panelLocaleCookieName)?.value;
  return value && isSupportedLocale(value) ? (value as Locale) : defaultLocale;
}
