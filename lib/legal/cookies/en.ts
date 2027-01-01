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
      purpose: "Storing the user's choice in the cookie banner, verifying consent validity (schema V3) and synchronizing state across tabs.",
      category: "Strictly necessary (consent choice accountability)",
      storage: "Browser cookie (mandatory source) + localStorage mirror",
      dataScope: "Schema version (3), consent flags (necessary, analytics, marketing), provider active flags, updatedAt and expiresAt timestamps.",
      retention: "180 days (application technical parameter, not a statutory requirement).",
      triggerCondition: "Saving a selection in the cookie banner or the \"Cookie settings\" panel.",
      removalCondition: "Expiration after 180 days, changing preferences, clearing site data in the browser or invalidation upon storage write failure.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Temporarily preserving a draft request for quotation (RFQ) when moving from an offer view to the full RFQ form.",
      category: "Strictly necessary / functional (user-requested form)",
      storage: "Browser sessionStorage",
      dataScope: "Draft RFQ form fields associated with the selected offerId (never written to marketing cookies).",
      retention: "Current browser tab session only.",
      triggerCondition: "User entering data into the inline RFQ form.",
      removalCondition: "Submitting the RFQ form, clearing the draft or closing the browser tab.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "wm_utm",
      purpose: "Optional first-party marketing campaign attribution for e-mail registration.",
      category: "Optional — marketing",
      storage: "Browser cookie + localStorage mirror (UTM envelope V2)",
      dataScope: "Strictly 4 fields: utm_source, utm_medium, utm_campaign, utm_content plus envelope version (2), V3 consent binding and expiry metadata.",
      retention: "Maximum 30 days, and never longer than the expiry date of the current marketing consent (180 days).",
      triggerCondition: "Only after prior valid V3 marketing consent and when UTM parameters are present in the current URL.",
      removalCondition: "Refusal, withdrawal or expiration of marketing consent, cross-tab consent removal or expiry after 30 days.",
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
        "The table below presents the complete inventory of cookies, localStorage and sessionStorage mechanisms actually implemented and active in the current portal codebase. This policy does not describe inactive tools as active.",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie Consent Mechanism (Schema V3) and Validity Rules",
      paragraphs: [
        "The portal uses a strict opt-in consent mechanism based on versioned schema V3 (CONSENT_SCHEMA_VERSION = 3). All optional categories (analytics and marketing) are unchecked by default until the user makes a deliberate choice.",
      ],
      bullets: [
        "The consent record remains valid for 180 days. This is an application technical parameter rather than a period mandated by law.",
        "The mandatory source of valid persisted consent is the wm_cookie_consent cookie, supported by a localStorage mirror for cross-tab synchronization. If the cookie is missing, corrupted, expired or inconsistent between storage layers, the application fails closed and does not activate optional mechanisms.",
        "Users may accept selected categories, reject all optional categories, and modify or withdraw their consent at any time.",
        "In the event of a material change to processing scope or purposes (such as adding a new purpose within a category), the consent schema version is incremented, invalidating prior consent and prompting a fresh choice.",
        "Browser limitations: if browser settings or extensions simultaneously block writing and deleting both cookies and localStorage, the application blocks optional mechanisms in the active runtime session (runtime denial lock) and displays an error notice, but after a manual page reload it cannot guarantee permanent deletion of data locked by the browser itself.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Optional UTM Campaign Attribution (Envelope V2)",
      paragraphs: [
        "First-party UTM attribution is used solely to measure which marketing campaign brought a user to register an account on the portal. UTM is classified as an optional marketing technology and operates under the following technical contract:",
      ],
      bullets: [
        "Consent requirement: UTM parameters are not written to cookies or localStorage prior to valid V3 marketing consent. Lack of consent or analytics-only consent results in no UTM storage or attribution read.",
        "Format and minimal data scope: data are stored solely in a versioned UTM V2 envelope tied to the current V3 consent timestamp and include at most four fields: utm_source, utm_medium, utm_campaign and utm_content (never copying full URLs or OAuth tokens).",
        "Retention: maximum 30 days from capture, and never beyond the expiration date of the current marketing consent (180 days). Reading the record does not extend its expiry.",
        "No historical recovery: legacy records without version V2 or captured before the current consent are rejected and never restored.",
        "E-mail registration validation: prior to form submission, both browser and server re-verify valid V3 consent and UTM V2 envelope consistency. Lack of attribution never blocks registration or sign-in.",
        "No automatic Google OAuth attribution: signing up or signing in via Google OAuth does not transmit or save utm_* parameters to the database.",
        "Independent voluntary survey: the \"How did you hear about us?\" dropdown (referral_source) on the registration form is a voluntary user declaration, not a cookie, and operates independently of marketing consent.",
      ],
      afterBulletsParagraphs: [
        "Device vs. database distinction: refusing, withdrawing or letting marketing consent expire deletes the local wm_utm entry from browser cookies and localStorage and stops further attribution. However, it does not automatically erase UTM parameters that may have already been saved in the Supabase database during a completed e-mail registration. Requests to erase attribution data stored in the database may be submitted to kontakt@wolnemoce.com (see the Privacy Policy for details).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status of External Tools (Analytics, Advertising, Authentication)",
      paragraphs: [
        "To avoid any ambiguity regarding actual tracking scope, first-party mechanisms and external tools are clearly distinguished below:",
      ],
      bullets: [
        "First-party UTM attribution (WolneMoce) — implemented as an optional marketing feature, activated solely after valid V3 marketing consent.",
        "Google Analytics 4 (GA4) — currently INACTIVE. No measurement ID is configured in production; the codebase prepares only Basic Consent Mode (strict opt-in, no script loading before analytics consent and permanent denial of advertising signals ad_storage, ad_user_data and ad_personalization).",
        "Meta Pixel — currently INACTIVE. No Pixel ID is configured in production; the codebase prepares strict opt-in loading and consent revocation handling.",
        "Google OAuth — optional authentication (sign-in and registration) mechanism, not an analytics or marketing tracker; does not perform automatic UTM attribution.",
        "Vercel Web Analytics — the package is neither installed nor integrated in the application codebase (no measurement script loaded in the browser); the Vercel platform toggle status is subject to separate confirmation and disabling upon owner decision.",
      ],
      afterBulletsParagraphs: [
        "Granting marketing consent in the cookie banner covers solely the category described above (currently first-party UTM attribution) and does not constitute consent for Google Ads, newsletters, direct e-mail/SMS marketing or data sharing with inactive providers. Any future activation of GA4, Meta Pixel or other external tools requires a separate decision, disclosure review and consent update.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, Infrastructure and Signed URLs",
      paragraphs: [
        "Supabase Auth session mechanisms (@supabase/ssr) are strictly necessary to keep users signed in, protect access to the user panel and safeguard forms against unauthorized access.",
        "Infrastructure providers (Vercel and Supabase) may process technical network parameters and server logs necessary for routing, availability and protection against attacks and abuse.",
        "Time-limited access links (Signed URLs) used to securely download private RFQ attachments and images are not cookies or tracking technologies.",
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
