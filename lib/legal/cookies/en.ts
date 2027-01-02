import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyEn: CookiePolicyDocument = {
  locale: "en",
  inventory: [
    {
      name: "sb-* (Supabase Auth session cookies)",
      purpose: "Maintaining the logged-in user session, handling PKCE authentication flows, authorizing panel access and protecting accounts.",
      category: "Strictly necessary / security",
      storage: "HTTP cookie (managed by @supabase/ssr)",
      dataScope: "Access token, refresh token and authentication session state data.",
      retention: "According to Supabase Auth session configuration (until sign-out or session expiration).",
      triggerCondition: "Signing in, registering or accessing protected areas of the portal.",
      removalCondition: "User sign-out, session expiration or manual deletion of cookies in the browser.",
      provider: "Supabase (application first-party domain)",
    },
    {
      name: "wm_locale",
      purpose: "Remembering the selected portal interface language and keeping language consistent in the user panel.",
      category: "Strictly necessary / functional (language preference)",
      storage: "Browser cookie",
      dataScope: "Language code: pl, en, de, uk, es, fr or zh.",
      retention: "365 days (31,536,000 s).",
      triggerCondition: "User selecting a language version or navigating to the panel from a chosen locale.",
      removalCondition: "Expiration after 365 days or deleting cookies in browser settings.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "wm_cookie_consent",
      purpose: "Storing the user's choice in the cookie banner, verifying decision validity (schema V3) and synchronizing state across tabs.",
      category: "Strictly necessary (consent choice record)",
      storage: "Browser cookie (mandatory source) + localStorage copy",
      dataScope: "Schema version (3), category settings (necessary, analytics, marketing), tool activation flags, and save/expiration dates.",
      retention: "Consent validity lasts 180 days (application technical parameter, not a statutory requirement). The cookie has a native 180-day browser lifetime, whereas localStorage does not expire automatically in the browser — once expired, the application rejects the invalid consent and stops using it, but reading alone does not physically delete the localStorage entry.",
      triggerCondition: "Saving a selection in the cookie banner or the \"Cookie settings\" panel.",
      removalCondition: "Validity expiration after 180 days (no further use), physical replacement upon saving a new choice, invalidation on write error, or manual deletion of site data by the user in browser settings.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Temporarily preserving a draft request for quotation (RFQ) when moving from an offer view to the full RFQ form.",
      category: "Strictly necessary / functional (user-requested form)",
      storage: "Browser sessionStorage",
      dataScope: "Draft RFQ form fields linked to the selected offer (never written to marketing cookies).",
      retention: "Current browser tab session only.",
      triggerCondition: "User entering data into the inline RFQ form.",
      removalCondition: "Submitting the RFQ form, clearing the draft or closing the browser tab.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "wm_utm",
      purpose: "Historical mechanism — automatic UTM campaign attribution is currently temporarily disabled; this entry is subject solely to selective cleanup of legacy data.",
      category: "Optional — marketing (CURRENTLY INACTIVE / legacy cleanup)",
      storage: "Browser cookie + localStorage copy (UTM envelope V2 if ever reactivated)",
      dataScope: "No new data are currently written. If ever reactivated in the future, strictly up to 4 fields: utm_source, utm_medium, utm_campaign, utm_content plus expiry metadata.",
      retention: "No new writes currently — legacy entries are selectively removed by the application on load (localStorage has no native browser TTL, so cleanup is performed by the app). If reactivated in the future: up to 30 days (native cookie lifetime), never exceeding the 180-day consent validity.",
      triggerCondition: "Currently NOT TRIGGERED (privacy safe mode OFF — no new entries are created regardless of consent).",
      removalCondition: "Automatic selective cleanup by the application in safe mode (within browser capabilities) or manual deletion of site data by the user.",
      provider: "WolneMoce (first-party)",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "Portal Operator and Contact",
      paragraphs: [
        `The operator of the ${LEGAL_CONTROLLER.brand} portal (${LEGAL_CONTROLLER.domain}) and controller of related data is ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `For questions regarding cookies, browser storage technologies and privacy, you may contact us by e-mail at ${LEGAL_CONTROLLER.email} or by phone at ${LEGAL_CONTROLLER.phone}.`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "What Cookies Are and the Legal Framework",
      paragraphs: [
        "Cookies are small text files stored on a user's terminal device by a web browser. Similar functions are performed by browser storage mechanisms such as localStorage and sessionStorage.",
        "Storing information or accessing information already stored on a user's terminal device is governed in particular by Articles 399 and 400 of the Polish Electronic Communications Law of 12 July 2024 (PKE), and — to the extent personal data are processed — by Regulation (EU) 2016/679 (GDPR).",
        "Technologies strictly necessary to provide a service explicitly requested by the user (such as maintaining a login session, remembering language preference, recording consent choices or keeping a temporary RFQ form draft) are used without requiring separate marketing consent. Optional technologies require prior, informed and voluntary user consent (strict opt-in model).",
      ],
    },
    {
      id: "technology-inventory",
      title: "Inventory of Technologies Actually Used on the Portal",
      paragraphs: [
        "The table below presents the complete inventory of cookies and browser storage mechanisms used on the portal, clearly marking technologies that are currently inactive (including the temporarily disabled wm_utm mechanism, which is only subject to selective cleanup).",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie Consent Mechanism (Schema V3) and Validity Rules",
      paragraphs: [
        "The portal uses a strict opt-in consent mechanism based on versioned schema V3. Because all optional tools (GA4 analytics, Meta Pixel and automatic UTM attribution) are currently inactive, the portal uses only strictly necessary technologies and does not solicit consent for undefined future purposes.",
      ],
      bullets: [
        "The consent record remains valid for 180 days (an application technical parameter rather than a period required by law). The wm_cookie_consent cookie has a native 180-day browser lifetime, whereas the localStorage copy does not expire automatically in the browser — once expired, the application rejects the invalid consent and does not use it further (prompting for a fresh choice), though reading alone does not physically delete the localStorage entry; physical removal or replacement happens upon saving a new choice, invalidation on write error, or manual site-data deletion by the user. Separately, the application performs selective physical cleanup of legacy wm_utm entries from cookies and localStorage within browser capabilities.",
        "The primary source of persisted choice is the wm_cookie_consent cookie, supported by a localStorage copy for synchronization across browser tabs. If the cookie is missing, corrupted, expired or inconsistent with localStorage, the application does not activate any optional tools.",
        "All optional categories are unchecked by default and remain inactive whenever no tool in that category is enabled. Users may open cookie settings at any time to confirm strictly necessary technologies.",
        "Activating any analytics or marketing tool in the future or changing processing purposes requires prior updated notice and fresh explicit consent — prior selections do not authorize future activation.",
        "Browser limitations: if browser settings or extensions block writing or deleting cookies and localStorage, the application blocks optional tools in the active session and displays an error notice, but cannot guarantee permanent physical deletion of data locked by the browser itself.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Temporarily Disabled UTM Campaign Attribution (Envelope V2)",
      paragraphs: [
        "Automatic UTM campaign attribution is a prepared marketing feature that is currently temporarily disabled in privacy safe mode. The portal does not run it on either the browser or managed server registration flows:",
      ],
      bullets: [
        "No new writes: the portal does not capture new UTM parameters from page URLs and does not write new wm_utm entries to cookies or localStorage — even if a user previously granted marketing consent.",
        "Selective cleanup of legacy entries: when the application loads, any older wm_utm entries in cookies and localStorage are selectively removed (within browser technical capabilities) without touching login sessions, the wm_locale language preference, wm_cookie_consent or RFQ drafts, and without altering URL parameters.",
        "E-mail and Google OAuth registration protection: in safe mode the server ignores UTM parameters during e-mail registration, and Google OAuth sign-in/sign-up does not perform automatic UTM attribution. Absence of attribution never affects account creation or sign-in.",
        "Independent voluntary survey: users may voluntarily indicate how they heard about the platform during registration or once after signing in to the user dashboard (\"How did you hear about us?\" / referral_source). Answering is not mandatory and the survey may be dismissed. Recording the response or dismissal is not a cookie, operates independently, and also prevents the survey from being shown again.",
        "Rules preserved for potential future reactivation: the hardened codebase (V3 marketing consent, UTM V2 envelope limited to 4 fields utm_source, utm_medium, utm_campaign, utm_content, maximum 30-day validity capped at the 180-day consent validity, rejection of legacy records) remains inactive and cannot be enabled via URL parameters, cookies or environment variables.",
      ],
      afterBulletsParagraphs: [
        "Device vs. Supabase database distinction: temporarily disabling UTM and clearing local wm_utm entries in the browser does not mean the portal never previously processed UTM or that historical records were automatically erased from Supabase. Earlier accounts may still retain historical UTM fields in the database; requests to erase them may be submitted to kontakt@wolnemoce.com (see the Privacy Policy for details).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status of External Tools (Analytics, Advertising, Authentication)",
      paragraphs: [
        "To avoid any ambiguity regarding actual tracking scope, first-party mechanisms and external tools are clearly distinguished below:",
      ],
      bullets: [
        "First-party UTM attribution (WolneMoce) — currently TEMPORARILY INACTIVE (safe mode OFF; no new writes, selective cleanup of legacy browser entries only).",
        "Google Analytics 4 (GA4) — currently INACTIVE. No measurement ID is configured in production; the codebase prepares only Basic Consent Mode (strict opt-in, no script loading before analytics consent and permanent denial of advertising signals ad_storage, ad_user_data and ad_personalization).",
        "Meta Pixel — currently INACTIVE. No Pixel ID is configured in production; the codebase prepares strict opt-in loading and consent revocation handling.",
        "Google OAuth — optional authentication (sign-in and registration) mechanism, not an analytics or marketing tracker; does not perform automatic UTM attribution.",
        "Vercel Web Analytics — the package is neither installed nor integrated in the application codebase (no measurement script loaded in the browser); the Vercel platform toggle status is subject to separate confirmation and disabling upon owner decision.",
      ],
      afterBulletsParagraphs: [
        "Cookie banner preferences never constitute consent for Google Ads, newsletters, direct e-mail/SMS marketing or data sharing with inactive providers. Any future activation of UTM, GA4, Meta Pixel or other tools requires a separate decision, updated disclosure and fresh user consent.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, Infrastructure and Signed URLs",
      paragraphs: [
        "Supabase Auth session mechanisms are strictly necessary to keep users signed in, protect access to the user panel and safeguard forms against unauthorized access.",
        "Infrastructure providers (Vercel and Supabase) may process technical network parameters and server logs necessary for routing, availability and protection against attacks and abuse.",
        "Public company showcase project photos are stored in a public Supabase Storage bucket (company-project-images) without time-limited links. Time-limited access links (Signed URLs) are used solely for private RFQ attachments and are not cookies or tracking technologies.",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "Managing Consent and Deleting Cookies",
      paragraphs: [
        "Users may open the settings panel at any time to adjust selected categories or completely withdraw previously granted consent without affecting access to core portal features.",
        "Upon consent withdrawal, the application selectively removes application-accessible optional cookies and local entries linked to the withdrawn category (including wm_utm upon marketing withdrawal, and — should external tools ever be activated in the future — application-accessible analytics and marketing cookies such as _ga, _ga_*, _gid, _gat, _fbp, _fbc), without affecting Supabase session cookies, the wm_locale language preference or RFQ form drafts.",
        "The application cannot technically delete cookies belonging to external third-party domains or cookies marked with the HttpOnly flag; users can additionally delete them directly in their web browser settings.",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "Effects of Disabling Cookies and Browser Storage",
      paragraphs: [
        "Refusing or withdrawing optional consents does not restrict browsing offers, publishing requests, registering an account, signing in with e-mail or signing in with Google OAuth.",
        "Disabling strictly necessary cookies or local storage in browser settings may, however, prevent signing in, maintaining a user panel session, remembering language selection or persisting cookie banner preferences.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Changes to the Cookie Policy and Versioning",
      paragraphs: [
        "This Cookie Policy carries a document identifier, version number and effective date shown in the document header. It is updated before introducing new technology categories, changing providers or activating tools that require user consent.",
        "The history of prior document versions is maintained in the project repository for accountability.",
      ],
    },
  ],
};
