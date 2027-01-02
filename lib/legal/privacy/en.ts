import {
  LEGAL_CONTROLLER,
  type PrivacyPolicyDocument,
} from "../governance";

export const privacyPolicyEn: PrivacyPolicyDocument = {
  locale: "en",
  sections: [
    {
      id: "controller-and-contact",
      title: "Data Controller and Contact",
      paragraphs: [
        `The controller of personal data processed within the ${LEGAL_CONTROLLER.brand} portal (${LEGAL_CONTROLLER.domain}) is ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `For matters relating to personal data protection and exercising rights under the GDPR, you may contact the Controller directly by e-mail at ${LEGAL_CONTROLLER.email} or by phone at ${LEGAL_CONTROLLER.phone}.`,
        "The Controller has not appointed a Data Protection Officer (DPO); all privacy-related inquiries are handled directly through the contact channel indicated above.",
      ],
    },
    {
      id: "scope-and-b2b-model",
      title: "Scope of the Document and B2B Nature of the Portal",
      paragraphs: [
        `This Privacy Policy describes the rules for processing personal data on ${LEGAL_CONTROLLER.domain}, connecting businesses seeking contractors and subcontractors with plants offering available production capacity.`,
        "WolneMoce operates in a B2B (business-to-business) model. Although data of legal entities as such do not generally constitute personal data, in practice using the portal involves processing personal data of natural persons — in particular sole proprietors, board members, owners, proxies, employees and contact persons representing enterprises.",
        "The rules governing cookies and browser local storage technologies are described in detail in the separate Cookie Policy.",
      ],
    },
    {
      id: "data-subjects",
      title: "Categories of Data Subjects",
      paragraphs: [
        "Data processing within the portal may concern in particular the following categories of individuals:",
      ],
      bullets: [
        "company owners and sole proprietors,",
        "employees, company representatives and operators of company accounts,",
        "contact persons named in company profiles, offers and requests for quotation (RFQs),",
        "users publishing production requests and companies declaring interest in such requests,",
        "individuals contacting the Controller via the contact form, e-mail or phone, including persons reporting violations.",
      ],
    },
    {
      id: "data-categories",
      title: "Categories of Processed Data",
      paragraphs: [
        "The scope of processed data depends on the portal features used by the user:",
      ],
      bullets: [
        "identification and contact details: first and last name, business or provided e-mail address, phone number, job title and contact person details,",
        "company data: company name, NIP, REGON, KRS, registered address, industry, service scope, business description, website URL and public registry data fetched on user request from the Polish GUS (REGON) registry by NIP,",
        "business content: available production capacity offers, descriptions and photos of sample projects, requests for quotation (RFQs), production requests (title, industry, service type, need description, specifications, timeline, general location, preferred region and optional budget) and expressions of interest,",
        "RFQ attachments and metadata of files uploaded as part of inquiries,",
        "voluntary response to the acquisition source survey (\"How did you hear about us?\" — referral_source field) or a record of dismissing it, provided independently of marketing consent,",
        "optional UTM campaign attribution data (utm_source, utm_medium, utm_campaign, utm_content) — this feature is currently temporarily disabled in privacy safe mode (the portal does not record new UTM data in managed registration flows); however, historical UTM records saved earlier may still remain in the database,",
        "technical and authentication data: Supabase account identifiers (e.g. user_id, company_id), session data, server logs, IP address, browser details as well as moderation statuses and administrative notes.",
      ],
      afterBulletsParagraphs: [
        "The portal does not currently process online payments or payment cards (Stripe integration is inactive). If payments or invoicing are introduced in the future, this Privacy Policy will be updated prior to deployment.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Purposes and Legal Bases for Processing",
      paragraphs: [
        "The Controller assigns a separate legal basis to each processing purpose. Accepting the Terms of Service does not constitute blanket consent to all data processing operations, and an individual representing a company is not automatically treated as the contracting party to every contract concluded by that company.",
      ],
      bullets: [
        "User account management and provision of portal electronic services: Art. 6(1)(b) GDPR (for a natural-person entrepreneur entering into a service contract) or Art. 6(1)(f) GDPR (for employees and representatives of legal entities — legitimate interest in performing the B2B contract with the represented entity and operating the account).",
        "Maintaining company profiles, publishing offers and production requests, handling RFQs, expressions of interest and optional GUS registry lookup on user request: Art. 6(1)(b) GDPR or Art. 6(1)(f) GDPR (delivery of B2B portal functionality and business-to-business communication).",
        "Handling RFQ attachments and time-limited access to private files (Signed URLs): Art. 6(1)(b) GDPR or Art. 6(1)(f) GDPR (secure exchange of business documentation).",
        "IT security, technical logs, content moderation, abuse prevention and operational notifications for portal administrators: Art. 6(1)(f) GDPR (Controller's legitimate interest in protecting the service, accounts and users).",
        "Handling contact form inquiries, violation reports, complaints and inquiries concerning partner services (e.g. Credos or LogiMarket — solely upon the user's explicit inquiry): Art. 6(1)(b) GDPR (pre-contractual steps) or Art. 6(1)(f) GDPR (handling business correspondence).",
        "Voluntary survey \"How did you hear about us?\" (referral_source): Art. 6(1)(f) GDPR (legitimate interest in basic, aggregated evaluation of acquisition channels based on information voluntarily provided by the user).",
        "Optional UTM marketing attribution (currently temporarily disabled): if re-enabled in the future, solely on the basis of prior voluntary user consent (Art. 6(1)(a) GDPR) in conjunction with Art. 399 of the Polish Electronic Communications Law (PKE); for any historical records stored in the database, users may request erasure at any time.",
        "Establishing, exercising or defending legal claims: Art. 6(1)(f) GDPR.",
        "Legal, accounting and tax obligations (solely to the extent paid settlements or statutory record-keeping duties arise): Art. 6(1)(c) GDPR.",
      ],
    },
    {
      id: "production-requests-and-visibility",
      title: "Production Requests, Expressions of Interest and Data Visibility",
      paragraphs: [
        "Public views of production requests display only the information needed to assess the scope of the job, such as title, industry, service type, description of need, specifications, deadline, general location, optional budget and public request status.",
        "The public view does not disclose the requester's contact details, internal technical identifiers (user_id, company_id, capacity_request_id), administrative notes or moderation rejection reasons.",
        "When a company declares interest in a production request, limited details about the interested company (company name, general location, industry, verification status and submission date) are made available to the request author in the user panel to evaluate potential B2B cooperation. Detailed contact data are not automatically published publicly.",
        "Scope of company verification: processing business registry data for company verification and displaying a \"Verified\" designation means solely that the Operator has verified the company's registration data. Such verification does not constitute a recommendation of the company, confirmation of its commercial reliability, solvency, production capacity, technical competence, certifications or licenses, nor any guarantee of product or service quality or performance of commercial obligations.",
      ],
    },
    {
      id: "company-projects",
      title: "Descriptions and Photos of Sample Projects",
      paragraphs: [
        "A user or company may add descriptions and photos of sample projects to their profile which, after passing moderation, may be publicly visible on the company profile page.",
      ],
      bullets: [
        "Sample project photos are stored in a public file storage bucket (Supabase Storage public bucket company-project-images) intended for public display on the company profile page — they are not private files and do not use time-limited access links.",
        "Users must not upload personal data of third parties, client data or NDA-covered materials without an appropriate legal basis or consent.",
        "Published content should be limited to information that the company is entitled to disclose publicly.",
      ],
    },
    {
      id: "utm-attribution-and-no-ad-profiling",
      title: "Temporarily Disabled UTM Attribution and Absence of Advertising Profiling",
      paragraphs: [
        "The portal does not currently run third-party analytics or advertising tools: Google Analytics 4 (GA4) and Meta Pixel are inactive and do not collect data. The service does not engage in advertising profiling, remarketing or selling data to advertising entities.",
        "Automatic UTM campaign attribution (utm_source, utm_medium, utm_campaign, utm_content) is a prepared feature that is currently temporarily disabled. The portal does not capture new UTM parameters from page URLs, does not write new wm_utm entries to the user's device, and does not save new UTM data in managed e-mail or Google OAuth registration flows — regardless of prior consent settings. Any legacy wm_utm entries in the browser are selectively removed by the application where browser settings allow.",
        "Users may voluntarily indicate how they heard about the platform during registration or once after signing in to the user dashboard (\"How did you hear about us?\" survey — referral_source). Answering is not mandatory, and the survey may be dismissed. Recording the response or dismissal also prevents the survey from being shown again.",
        "Historical database records: temporarily disabling UTM does not mean the portal never processed UTM previously or that historical records were automatically erased from Supabase. Accounts created earlier may still retain historical attribution entries in account metadata and the profiles table. To request erasure of historical UTM data from your account, please contact kontakt@wolnemoce.com. Any future re-activation of UTM attribution requires a separate decision, accountability and retention rules, and updated user notice.",
      ],
    },
    {
      id: "operational-logs-notifications-and-security",
      title: "Operational Data, Logs and Administrative Notifications",
      paragraphs: [
        "To ensure stability and security, the service processes technical and operational data resulting from ongoing application operation, including server logs, basic technical events, moderation statuses and abuse-prevention controls.",
        "Logged-in and authorized portal administrators may receive operational browser push notifications (Web Push) alerting them to new contact submissions, registrations or activity requiring moderation. This mechanism does not install push notifications or tracking files on end users' devices.",
        "Operational processing serves solely to maintain, secure and moderate the B2B portal, and not for advertising tracking of users.",
      ],
    },
    {
      id: "recipients-and-providers",
      title: "Data Recipients and Service Providers",
      paragraphs: [
        "Personal data may be disclosed solely to the extent necessary for the described purposes to the following categories of recipients and providers actually used by the portal:",
      ],
      bullets: [
        "Supabase — PostgreSQL database hosting, user authentication (Supabase Auth) and file storage (both public showcase project images and private RFQ attachments),",
        "Vercel — web application hosting, edge routing and technical server logs (Vercel Web Analytics is not integrated in the application code),",
        "Google (Google OAuth) — solely where the user chooses optional sign-in or sign-up via a Google account (authentication mechanism only, without transferring UTM attribution),",
        "SMTP e-mail provider — delivery of transactional messages, inquiry notifications and responses to contact form submissions,",
        "Statistics Poland — GUS (public REGON registry API) — lookup of public business registry details by NIP solely upon user request,",
        "LanguageTool (api.languagetool.org) — optional Polish spellchecking solely when the user triggers the proofreading function in a company profile or offer form,",
        "browser push notification delivery services — solely for operational notifications sent to authorized portal administrators,",
        "business partners (e.g. Credos or LogiMarket) — solely when the user deliberately submits an inquiry regarding a partner service via the contact form, strictly to the extent required to handle that inquiry,",
        "legal advisors, accounting office and public authorities — solely where required by law or necessary to protect legal claims.",
      ],
      afterBulletsParagraphs: [
        "Currently inactive providers: Google Analytics 4 (GA4), Meta Pixel, Stripe and Resend are not actively used to process portal user data. Any future activation of these tools will occur only after a separate update of privacy disclosures and, where required, separate user consent.",
      ],
    },
    {
      id: "international-transfers",
      title: "Transfers of Data Outside the European Economic Area (EEA)",
      paragraphs: [
        "Due to the use of international technical infrastructure and authentication providers (in particular Vercel, Supabase or Google when using OAuth sign-in), certain data may be processed outside the European Economic Area (EEA).",
        "Where data are transferred outside the EEA, the Controller seeks to ensure that the transfer takes place using appropriate legal safeguards under Chapter V of the GDPR (Arts. 44–49 GDPR), such as European Commission adequacy decisions or Standard Contractual Clauses (SCCs), in accordance with the terms of the respective provider.",
        "Detailed information regarding current transfer safeguards applied by providers may be obtained by contacting the Controller at kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "data-retention",
      title: "Data Retention Period",
      paragraphs: [
        "The Controller applies the storage limitation principle, distinguishing between local browser data and data stored in server infrastructure:",
      ],
      bullets: [
        "account, company profile, offer, production request, expression of interest and RFQ data: for the duration of portal use and account existence, and after account deletion or termination of cooperation for the period necessary to fulfill legal obligations and establish, exercise or defend claims,",
        "browser-stored data: language preference (wm_locale) — browser cookie with a native 365-day lifetime; cookie banner choice (wm_cookie_consent) — 180-day validity period for the cookie plus a copy in localStorage (localStorage has no native automatic browser expiration; after 180 days the application rejects the expired consent and stops using it, though reading alone does not physically delete the localStorage entry — physical removal or replacement occurs upon saving a new choice, invalidation on write error, or manual site-data deletion by the user); temporary RFQ draft in tab session storage — until form submission or closing the tab; legacy wm_utm entry — temporarily disabled (no new entries are created, while older wm_utm entries are selectively removed by the application from cookies and localStorage within browser capabilities; if re-enabled in the future, maximum validity is 30 days and never longer than the 180-day consent validity),",
        "historical UTM attribution data saved earlier in the Supabase database: in safe mode the portal does not store new UTM values in managed registration flows; previously saved records are not yet automatically deleted and remain stored with the account until account deletion, fulfillment of a user erasure request or implementation of a retention and anonymization procedure,",
        "contact correspondence and reports: for the period necessary to handle the matter and safeguard potential claims,",
        "technical and security logs: for the period necessary to maintain security, diagnose errors and prevent abuse,",
        "accounting and tax records (if paid services are introduced in the future): for the period required by applicable tax and accounting laws.",
      ],
    },
    {
      id: "user-rights",
      title: "Rights of Data Subjects",
      paragraphs: [
        "Under the terms set out in the GDPR, every data subject has the following rights:",
      ],
      bullets: [
        "right of access to personal data and to obtain a copy thereof (Art. 15 GDPR),",
        "right to rectification of inaccurate data or completion of incomplete data (Art. 16 GDPR),",
        "right to erasure — the \"right to be forgotten\" (Art. 17 GDPR),",
        "right to restriction of processing (Art. 18 GDPR),",
        "right to data portability — where processing is carried out by automated means based on consent or contract (Art. 20 GDPR),",
        "right to object to processing based on the Controller's legitimate interest (Art. 21 GDPR),",
        "right to withdraw consent at any time, without affecting the lawfulness of processing carried out prior to withdrawal (Art. 7(3) GDPR),",
        "right to lodge a complaint with a supervisory authority — in Poland with the President of the Personal Data Protection Office (UODO), and for individuals in other EU Member States also with the competent national supervisory authority.",
      ],
      afterBulletsParagraphs: [
        `The portal does not currently provide a fully automated self-service panel for exercising all GDPR rights. Requests to exercise your rights may be submitted directly by e-mail to ${LEGAL_CONTROLLER.email} (or by phone at ${LEGAL_CONTROLLER.phone}). Cookie and device-side UTM attribution preferences can also be managed at any time via the "Cookie settings" button in the portal footer.`,
      ],
    },
    {
      id: "voluntariness-and-automated-decisions",
      title: "Voluntary Provision of Data and Absence of Automated Decision-Making",
      paragraphs: [
        "Providing data marked as required in registration, company profile, offer, production request, RFQ and contact forms is voluntary, but necessary to use those features. Answering the \"How did you hear about us?\" survey and granting optional cookie consents are completely voluntary and are not a condition for creating an account or using the portal.",
        "The Controller does not make decisions based solely on automated processing, including profiling, that produce legal effects or similarly significantly affect users (Art. 22 GDPR).",
      ],
    },
    {
      id: "security-and-rfq-attachments",
      title: "Data Security and RFQ Attachments",
      paragraphs: [
        "The Controller applies technical and organizational measures appropriate to the risk, including encrypted data transmission, user authentication and database access controls. Public company project showcase photos are stored in a separate public storage bucket, whereas private RFQ attachments are stored in private storage and shared solely via time-limited access links (Signed URLs).",
        "Users should safeguard their account credentials and avoid sharing temporary attachment links with unauthorized parties.",
        "When submitting requests for quotation (RFQs), users should not upload excessive personal data or documentation they are not authorized to share. The user is responsible for the lawfulness of submitting technical drawings, specifications and other attachments.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Changes to the Privacy Policy and Versioning",
      paragraphs: [
        "This Privacy Policy carries a version number and effective date displayed in the document header. The document may be updated in response to portal feature development, provider changes, activation of new tools (such as payments or external analytics) or changes in applicable law.",
        "The Controller will communicate material changes to data processing rules on the portal and, where appropriate, electronically. Previous versions of the document are preserved in the project repository history for accountability purposes.",
      ],
    },
  ],
};
