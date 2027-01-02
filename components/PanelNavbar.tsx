import Navbar from "./Navbar";
import PanelNavLinks from "./PanelNavLinks";
import VoluntaryReferralPrompt from "./panel/VoluntaryReferralPrompt";
import { getPanelLocale } from "@/lib/i18n/panelLocale";
import { getDictionary } from "@/lib/i18n/getDictionary";
import {
  fetchMyReferralPromptShouldShow,
  type ReferralPromptRpcClient,
} from "@/lib/referralPrompt";
import { createClient } from "@/lib/supabase/server";

export default async function PanelNavbar() {
  const locale = await getPanelLocale();
  const dictionary = getDictionary(locale);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let unreadCount = 0;
  let activeCapacityRequestInterestsCount = 0;
  let showReferralPrompt = false;
  if (user) {
    const [{ data: company }, shouldShowReferral] = await Promise.all([
      supabase
        .from("companies")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle(),
      fetchMyReferralPromptShouldShow(
        supabase as unknown as ReferralPromptRpcClient
      ),
    ]);
    showReferralPrompt = shouldShowReferral;

    if (company) {
      const { count } = await supabase
        .from("inquiries")
        .select("id", { count: "exact", head: true })
        .eq("company_id", company.id)
        .neq("status", "archived")
        .is("recipient_read_at", null);
      unreadCount = count ?? 0;

      const { data: interestCount, error: interestCountError } =
        await supabase.rpc("count_my_active_capacity_request_interests");

      if (interestCountError) {
        console.warn("Failed to count active capacity request interests for panel nav.", {
          code: interestCountError.code,
        });
      }

      activeCapacityRequestInterestsCount = Number(interestCount ?? 0);
    }
  }

  const navLabels = {
    panel: dictionary.panel.nav.dashboard,
    profile: dictionary.panel.nav.profile,
    offers: dictionary.panel.nav.offers,
    projects: dictionary.panel.nav.projects,
    inquiries: dictionary.panel.nav.receivedInquiries,
    sentInquiries: dictionary.panel.nav.sentInquiries,
    myInterests: dictionary.panel.nav.myInterests,
    myRequests: dictionary.panel.nav.myRequests,
    settings: dictionary.panel.nav.settings,
  };

  return (
    <>
      <Navbar locale={locale} />
      <PanelNavLinks
        locale={locale}
        unreadCount={unreadCount}
        activeCapacityRequestInterestsCount={activeCapacityRequestInterestsCount}
        labels={navLabels}
      />
      {showReferralPrompt ? (
        <VoluntaryReferralPrompt
          labels={dictionary.panel.referralPrompt}
          options={dictionary.auth.register.referralOptions}
        />
      ) : null}
    </>
  );
}
