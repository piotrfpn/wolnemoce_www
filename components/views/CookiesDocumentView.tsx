import Link from "next/link";
import CookieSettingsButton from "@/components/analytics/CookieSettingsButton";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import PageHero from "@/components/PageHero";
import { defaultLocale, getLocalizedPath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { resolvePublicCookiePolicy } from "@/lib/legal/cookies";
import {
  LEGAL_DOCUMENTS_META,
  LEGAL_UI_LABELS,
  SOURCE_LANGUAGE_CLAUSE,
  type LegalSection,
} from "@/lib/legal/governance";

type LegalPageProps = {
  locale?: Locale;
};

export default function CookiesDocumentView({ locale = defaultLocale }: LegalPageProps) {
  const dictionary = getDictionary(locale);
  const t = dictionary.legal;
  const labels = LEGAL_UI_LABELS[locale];
  const resolved = resolvePublicCookiePolicy(locale, {
    meta: LEGAL_DOCUMENTS_META.cookies,
  });
  const th = labels.tableHeaders;
  const sections: readonly LegalSection[] = resolved.document.sections;

  return (
    <>
      <Navbar locale={locale} />
      <main>
        <PageHero
          label={t.label}
          title={t.cookies.title}
          description={t.cookies.description}
          icon="fas fa-cookie-bite"
        />

        <section className="section">
          <article className="mx-auto max-w-4xl rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm md:p-10">
            {resolved.mode === "approved" && (
              <dl className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs text-slate-700 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-slate-500">
                    {labels.documentIdLabel}
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-900">
                    {resolved.meta.documentId}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-slate-500">
                    {labels.versionLabel}
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {resolved.meta.version}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-slate-500">
                    {labels.effectiveDateLabel}
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {resolved.effectiveDate}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide text-slate-500">
                    {labels.sourceLanguageLabel}
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {labels.sourceLanguageValue}
                  </dd>
                </div>
              </dl>
            )}

            <div className="mb-8 rounded-2xl border border-[#1a5f3c]/20 bg-[#1a5f3c]/5 p-5 text-sm leading-7 text-[#1a5f3c]">
              <p>{SOURCE_LANGUAGE_CLAUSE[locale]}</p>
              {resolved.mode === "approved" && (
                <p className="mt-3 text-xs font-semibold text-slate-700">
                  {labels.reviewStatusLabel}: {labels.reviewStatusApproved}
                </p>
              )}
            </div>

            <div className="space-y-10">
              {sections.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-4"
                >
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {index + 1}. {section.title}
                  </h2>
                  <div className="space-y-4 text-sm leading-7 text-slate-700">
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={`${section.id}-p-${pIdx}`}>{paragraph}</p>
                    ))}

                    {resolved.mode === "approved" &&
                      section.id === "technology-inventory" && (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200">
                          <table className="min-w-[820px] w-full border-collapse text-left text-xs leading-5">
                            <thead className="bg-slate-100 text-slate-900">
                              <tr>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.name}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.purpose}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.category}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.storage}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.dataScope}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.retention}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.triggerCondition}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.removalCondition}</th>
                                <th className="border-b border-slate-200 px-3 py-2.5 font-bold">{th.provider}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                              {resolved.document.inventory.map((row) => (
                                <tr key={row.name} className="align-top">
                                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                                    {row.name}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.purpose}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.category}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.storage}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.dataScope}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.retention}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.triggerCondition}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.removalCondition}</td>
                                  <td className="px-3 py-2.5 text-slate-700">{row.provider}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="list-disc space-y-2 pl-5">
                        {section.bullets.map((item, bIdx) => (
                          <li key={`${section.id}-b-${bIdx}`}>{item}</li>
                        ))}
                      </ul>
                    )}

                    {section.afterBulletsParagraphs?.map((paragraph, aIdx) => (
                      <p key={`${section.id}-a-${aIdx}`}>{paragraph}</p>
                    ))}

                    {(section.id === "managing-and-withdrawing-consent" ||
                      section.id === "consent-management") && (
                      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#1a5f3c]/20 bg-[#1a5f3c]/5 p-4">
                        <span className="text-sm font-medium text-slate-800">
                          {labels.cookieSettingsActionHint}
                        </span>
                        <CookieSettingsButton
                          locale={locale}
                          className="cursor-pointer rounded-xl bg-[#1a5f3c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#14472d] focus:outline-none focus:ring-2 focus:ring-[#1a5f3c] focus:ring-offset-2"
                        />
                      </div>
                    )}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-sm">
              <Link
                href={getLocalizedPath("/polityka-prywatnosci", locale)}
                className="font-semibold text-[#1a5f3c] underline underline-offset-4 transition hover:text-[#14472d]"
              >
                {labels.relatedPrivacyLink}
              </Link>
            </div>
          </article>
        </section>
      </main>
      <Footer locale={locale} />
    </>
  );
}
