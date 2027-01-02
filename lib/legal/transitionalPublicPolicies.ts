import type { LegalLocale, LegalSection } from "./governance";

export const TRANSITIONAL_PRIVACY_SECTION_IDS = [
  "controller",
  "gdpr-contact",
  "data-subjects",
  "data-categories",
  "purposes-and-legal-bases",
  "production-requests-visibility",
  "operational-data-and-logs",
  "marketing-analytics-and-attribution",
  "recipients-and-infrastructure",
  "stripe-payments",
  "eea-transfers",
  "retention-periods",
  "user-rights",
  "voluntariness",
  "automated-decisions",
  "data-security",
  "rfq-attachments",
  "company-projects",
  "partner-services-contact",
  "policy-changes",
] as const;

export type TransitionalPrivacySectionId =
  (typeof TRANSITIONAL_PRIVACY_SECTION_IDS)[number];

export const TRANSITIONAL_COOKIES_SECTION_IDS = [
  "operator-details",
  "cookies-definition",
  "analytics-marketing-consent-mode",
  "technology-categories",
  "supabase-auth-session",
  "infrastructure-providers",
  "forms-accounts-rfq",
  "consent-management",
  "effects-of-disabling",
  "policy-changes",
] as const;

export type TransitionalCookiesSectionId =
  (typeof TRANSITIONAL_COOKIES_SECTION_IDS)[number];

export type TransitionalPrivacyPolicyDocument = {
  locale: LegalLocale;
  /**
   * Sections 1..17 and 19..20; section 18 ("company-projects") is populated from
   * dictionary.legal.privacy.companyProjects in PrivacyDocumentView to preserve
   * exact parity with LIVE 3d234a9 across all 7 locales.
   */
  sectionsBeforeProjects: readonly LegalSection<TransitionalPrivacySectionId>[];
  sectionsAfterProjects: readonly LegalSection<TransitionalPrivacySectionId>[];
};

export type TransitionalCookiePolicyDocument = {
  locale: LegalLocale;
  sections: readonly LegalSection<TransitionalCookiesSectionId>[];
};

const privacyPl: TransitionalPrivacyPolicyDocument = {
  locale: "pl",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Administrator danych",
      paragraphs: [
        "Administratorem danych osobowych przetwarzanych w Serwisie jest Operator WolneMoce: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polska, NIP: 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "Kontakt w sprawach RODO",
      paragraphs: [
        "W sprawach dotyczących ochrony danych osobowych można kontaktować się pod adresem e-mail: kontakt@wolnemoce.com lub telefonem: +48 604 904 150.",
      ],
    },
    {
      id: "data-subjects",
      title: "Kategorie osób, których dane dotyczą",
      paragraphs: [
        "Przetwarzanie dotyczy kategorii osób korzystających z Serwisu lub występujących w relacjach B2B:",
      ],
      bullets: [
        "właściciele firm,",
        "pracownicy i reprezentanci firm,",
        "osoby kontaktowe wskazane w zapytaniach RFQ,",
        "użytkownicy dodający zapytania produkcyjne,",
        "użytkownicy i firmy zgłaszające zainteresowanie zapytaniami produkcyjnymi,",
        "administratorzy i operatorzy kont firmowych,",
        "osoby zgłaszające naruszenia lub kontaktujące się z Operatorem.",
      ],
    },
    {
      id: "data-categories",
      title: "Kategorie danych",
      paragraphs: [
        "W zależności od sposobu korzystania z Serwisu przetwarzane mogą być:",
      ],
      bullets: [
        "imię i nazwisko, e-mail, telefon i stanowisko,",
        "nazwa firmy, NIP, REGON i adres firmy,",
        "dane profilu firmy, branże, usługi, opis i strona WWW,",
        "treści ofert, treści RFQ i dane kontaktowe w RFQ,",
        "treści zapytań produkcyjnych, w tym tytuł, branża, rodzaj usługi, opis potrzeby, parametry zlecenia, termin, ogólna lokalizacja, preferowany region i budżet, jeżeli został podany,",
        "dane zgłoszeń zainteresowania zapytaniem produkcyjnym, w tym data zgłoszenia oraz ograniczone dane firmy zgłaszającej zainteresowanie,",
        "załączniki RFQ oraz metadane plików,",
        "dane techniczne, logi, adres IP, informacje o urządzeniu i przeglądarce,",
        "identyfikatory konta Supabase, dane sesji oraz identyfikatory techniczne, takie jak user_id, company_id lub capacity_request_id,",
        "dane administracyjne, notatki administratora, statusy moderacji oraz powody odrzucenia treści, jeżeli funkcja jest dostępna,",
        "dane płatnicze obsługiwane przez Stripe, jeżeli płatności zostaną wdrożone.",
      ],
      afterBulletsParagraphs: [
        "W przypadku korzystania z funkcji pobierania danych firmy na podstawie numeru NIP, Serwis może przetwarzać dane rejestrowe przedsiębiorcy lub firmy dostępne w publicznych rejestrach, w szczególności takie jak nazwa firmy, NIP, REGON, KRS, adres siedziby, forma prawna, status działalności oraz kody PKD. Dane te są wykorzystywane w celu ułatwienia uzupełnienia profilu firmy, weryfikacji danych rejestrowych, moderacji treści oraz zapewnienia bezpieczeństwa i wiarygodności Serwisu.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Cele i podstawy prawne",
      paragraphs: [
        "Dane osobowe przetwarzane są w następujących celach i na następujących podstawach prawnych:",
      ],
      bullets: [
        "świadczenie usług elektronicznych i obsługa konta - art. 6 ust. 1 lit. b RODO,",
        "obsługa profilu firmy, ofert, branż, rodzajów usług, panelu użytkownika, zapytań RFQ oraz zapytań produkcyjnych - art. 6 ust. 1 lit. b RODO,",
        "obsługa zgłoszeń zainteresowania zapytaniami produkcyjnymi i umożliwienie komunikacji B2B między użytkownikami - art. 6 ust. 1 lit. b RODO oraz art. 6 ust. 1 lit. f RODO,",
        "obsługa załączników RFQ, prywatnych plików i czasowych signed URLs - art. 6 ust. 1 lit. b RODO oraz art. 6 ust. 1 lit. f RODO w zakresie bezpieczeństwa i przeciwdziałania nadużyciom,",
        "obsługa faktur, księgowości i obowiązków podatkowych, jeżeli płatności lub rozliczenia zostaną uruchomione - art. 6 ust. 1 lit. c RODO,",
        "bezpieczeństwo IT, logi techniczne, zapobieganie nadużyciom, moderacja i ochrona Serwisu - art. 6 ust. 1 lit. f RODO,",
        "dochodzenie, ustalenie i obrona roszczeń - art. 6 ust. 1 lit. f RODO,",
        "kontakt, obsługa zgłoszeń, reklamacji i zapytań partnerskich - art. 6 ust. 1 lit. b lub f RODO zależnie od kontekstu sprawy,",
        "opcjonalna analityka (Google Analytics 4 — pomiar ruchu i zdarzeń konwersyjnych w celu oceny i poprawy działania portalu) oraz opcjonalny marketing (Meta Pixel — pomiar skuteczności kampanii w mediach społecznościowych), wyłącznie w przypadku ich skonfigurowania w środowisku wdrożeniowym i po uprzedniej wyraźnej zgodzie użytkownika - art. 6 ust. 1 lit. a RODO w związku z art. 399 Prawa komunikacji elektronicznej (PKE).",
      ],
      afterBulletsParagraphs: [
        "Serwis stosuje zasadę minimalizacji danych. Zakres danych powinien być ograniczony do informacji potrzebnych do działania konta, profilu firmy, ofert, zapytań produkcyjnych, RFQ, kontaktu, bezpieczeństwa i rozliczalności działań w portalu B2B.",
        "WolneMoce działa w modelu B2B. Dane osób prawnych same w sobie nie zawsze są danymi osobowymi, jednak w praktyce korzystania z Serwisu mogą być przetwarzane dane osób fizycznych, w tym użytkowników kont, osób kontaktowych, przedsiębiorców prowadzących jednoosobową działalność gospodarczą, właścicieli, reprezentantów i pracowników firm.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Zapytania produkcyjne, zainteresowania i widoczność danych",
      paragraphs: [
        "W publicznych widokach zapytań produkcyjnych WolneMoce pokazuje tylko informacje potrzebne do oceny charakteru zapytania, takie jak tytuł, branża, rodzaj usługi, opis potrzeby, parametry zlecenia, termin, ogólna lokalizacja, budżet, jeżeli został podany, oraz informacja o publicznym statusie zapytania.",
        "Publiczny widok zapytania produkcyjnego nie ujawnia danych kontaktowych zlecającego, danych administracyjnych, identyfikatorów technicznych, notatek administratora ani prywatnych danych firmy. Niepubliczne lub chronione mogą być w szczególności: e-mail użytkownika, e-mail do zapytań ofertowych, telefon, dane osoby kontaktowej, company_id, user_id, capacity_request_id, dane administracyjne, notatki admina, powód odrzucenia treści oraz dane kontaktowe zlecającego niewidoczne w publicznym widoku zapytania.",
        "W przypadku kliknięcia „Jestem zainteresowany” przy zapytaniu produkcyjnym ograniczone dane firmy deklarującej zainteresowanie, takie jak nazwa firmy, ogólna lokalizacja, branża, status weryfikacji oraz data zgłoszenia zainteresowania, mogą zostać udostępnione użytkownikowi, który opublikował zapytanie, w celu umożliwienia oceny zainteresowania i ewentualnego nawiązania kontaktu biznesowego.",
        "Dashboard może prezentować liczbę zainteresowań jako licznik, natomiast szczegóły zainteresowanych firm są dostępne w ograniczonym zakresie w dedykowanym widoku panelu właściciela zapytania. Dane kontaktowe nie są automatycznie ujawniane publicznie. Zakres widocznych danych może zależeć od ustawień profilu, statusu weryfikacji i funkcji dostępnych w danym momencie.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Dane operacyjne, logi i wewnętrzna analiza działania platformy",
      paragraphs: [
        "Serwis może analizować podstawowe dane biznesowe i operacyjne pochodzące z działania samej aplikacji, takie jak liczba rejestracji firm, liczba dodanych ofert, liczba zapytań ofertowych, statusy moderacji oraz podstawowe zdarzenia związane z obsługą konta i bezpieczeństwem.",
        "Dane te służą ocenie działania platformy, poprawie jakości usług, zapewnieniu bezpieczeństwa Serwisu oraz przeciwdziałaniu nadużyciom. Przetwarzanie odbywa się w zakresie niezbędnym do realizacji prawnie uzasadnionego interesu administratora, tj. art. 6 ust. 1 lit. f RODO.",
        "Sama wewnętrzna analiza operacyjna aplikacji jest odrębna od opcjonalnych narzędzi analitycznych i marketingowych opisanych poniżej i nie opiera się na opcjonalnych plikach cookies.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Opcjonalna analityka (GA4), marketing (Meta Pixel) i atrybucja UTM",
      paragraphs: [
        "W serwisie WolneMoce (https://www.wolnemoce.com) opcjonalne narzędzia zewnętrzne mogą zostać uruchomione wyłącznie po łącznym spełnieniu dwóch warunków: skonfigurowaniu odpowiedniego identyfikatora dostawcy w środowisku wdrożeniowym oraz udzieleniu przez użytkownika ważnej, wyraźnej zgody dla właściwej kategorii w panelu ustawień cookies (zasada strict opt-in; podstawa prawna: art. 6 ust. 1 lit. a RODO i art. 399 PKE). Dotyczy to Google Analytics 4 (GA4 — pomiar ruchu i zdarzeń konwersyjnych w celu oceny i poprawy działania portalu, wyłącznie po zgodzie analitycznej) oraz Meta Pixel (Facebook / Instagram — pomiar skuteczności kampanii w mediach społecznościowych, wyłącznie po zgodzie marketingowej). W kodzie aplikacji sygnały reklamowe Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) pozostają ustawione na wartość denied; ustawienie to dotyczy wyłącznie sygnałów Google po stronie aplikacji i nie przesądza o konfiguracji narzędzi Meta.",
        "Automatyczna atrybucja kampanii UTM w warstwie przeglądarki i aplikacji jest czasowo wyłączona (Safe Mode): aplikacja nie przechwytuje nowych parametrów UTM z adresów URL, nie zapisuje nowych wpisów wm_utm w przeglądarce, selektywnie usuwa dostępne historyczne wpisy wm_utm z przeglądarki oraz nie prezentuje ani nie eksportuje historycznych danych UTM w panelu administracyjnym. Informacja ta dotyczy warstwy aplikacji oraz przeglądarki i nie oznacza automatycznego usunięcia wcześniej zgromadzonych zapisów w bazie danych ani technicznego zamknięcia wszystkich niezależnych ścieżek zapisu po stronie bazy.",
        "Niezależnie od automatycznej atrybucji UTM użytkownik może podczas rejestracji lub jednorazowo po zalogowaniu w panelu dobrowolnie wskazać źródło informacji o serwisie (ankieta „Skąd o nas wiesz?” / referral_source). Udzielenie odpowiedzi nie jest obowiązkowe, a ankietę można pominąć. Zapis odpowiedzi lub informacji o pominięciu służy również zapobieganiu ponownemu wyświetlaniu ankiety. Dane podawane w formularzach, kontach, ofertach i RFQ są przetwarzane jako dane potrzebne do świadczenia usługi B2B, obsługi kontaktu, bezpieczeństwa i moderacji, a nie jako dane zbierane przez cookies marketingowe.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Odbiorcy danych i dostawcy infrastruktury",
      paragraphs: [
        "Dane mogą być przekazywane podmiotom wspierającym działanie Serwisu, w tym:",
      ],
      bullets: [
        "Supabase - infrastruktura bazy danych, uwierzytelniania użytkowników, Storage, bezpieczeństwa i usług backendowych,",
        "Vercel - hosting i infrastruktura aplikacji,",
        "Stripe - płatności i rozliczenia, jeżeli zostaną wdrożone,",
        "dostawcy poczty e-mail i narzędzi IT,",
        "biuro księgowe, kancelaria prawna i doradcy,",
        "organy publiczne, jeżeli wymagają tego przepisy prawa,",
        "Google (w związku z Google Analytics 4) oraz Meta (w związku z Meta Pixel) — jako potencjalni odbiorcy wyłącznie w przypadku skonfigurowania danego narzędzia w środowisku wdrożeniowym i jego uruchomienia po udzieleniu ważnej zgody użytkownika.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce korzysta z usług dostawców infrastruktury technicznej niezbędnych do działania portalu. Jednym z takich dostawców jest Supabase, wykorzystywany m.in. do obsługi bazy danych, uwierzytelniania użytkowników, przechowywania plików, mechanizmów bezpieczeństwa oraz usług backendowych.",
        "W zakresie, w jakim Supabase przetwarza dane osobowe w imieniu WolneMoce, działa jako podmiot przetwarzający na podstawie Data Processing Addendum oraz właściwych warunków świadczenia usług. Dane mogą obejmować w szczególności dane konta, dane kontaktowe, dane rejestracyjne, dane użycia oraz dane wprowadzone przez użytkowników do portalu.",
        "Supabase może korzystać z dalszych podmiotów przetwarzających w zakresie niezbędnym do świadczenia usług infrastrukturalnych. W przypadku transferów danych poza Europejski Obszar Gospodarczy stosowane są odpowiednie mechanizmy ochrony danych, w szczególności Standardowe Klauzule Umowne, jeżeli mają zastosowanie.",
        "W ramach funkcji zapytań produkcyjnych ograniczone dane firmy, która zgłosiła zainteresowanie, mogą być widoczne dla właściciela danego zapytania zgodnie z zasadami opisanymi w tej Polityce. Nie oznacza to publicznego udostępnienia danych kontaktowych ani automatycznego przekazania pełnych danych firmy.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "Jeżeli płatności zostaną wdrożone, Stripe może obsługiwać dane potrzebne do płatności, fakturowania, bezpieczeństwa, anti-fraud i 3D Secure. Operator nie przechowuje pełnych numerów kart ani kodów CVC. Stripe może działać jako niezależny administrator lub procesor zależnie od zakresu usługi i może przekazywać dane poza EOG przy zastosowaniu właściwych mechanizmów prawnych, takich jak standardowe klauzule umowne.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Transfer danych poza EOG",
      paragraphs: [
        "Dane mogą być przetwarzane poza Europejskim Obszarem Gospodarczym przez dostawców infrastruktury lub płatności. W takim przypadku stosowane są odpowiednie mechanizmy prawne, w szczególności decyzje stwierdzające odpowiedni stopień ochrony, standardowe klauzule umowne albo inne instrumenty przewidziane w RODO.",
      ],
    },
    {
      id: "retention-periods",
      title: "Okres przechowywania",
      paragraphs: [
        "Dane przetwarzane są przez okres adekwatny do celu przetwarzania:",
      ],
      bullets: [
        "dane konta - przez czas korzystania z Serwisu oraz okres przedawnienia roszczeń,",
        "faktury i dokumenty księgowe - zgodnie z przepisami podatkowymi,",
        "logi bezpieczeństwa - przez okres niezbędny do zapewnienia bezpieczeństwa,",
        "RFQ, zapytania produkcyjne, zgłoszenia zainteresowania i załączniki - przez okres potrzebny do świadczenia usługi, moderacji, bezpieczeństwa i roszczeń,",
        "Zapis aktualnego wyboru zgód cookies (wm_cookie_consent) jest przechowywany w przeglądarce przez maksymalnie 180 dni. W przypadku zmiany lub wycofania zgody zapis może zostać zaktualizowany. Opcjonalne pliki cookies mogą być przechowywane do czasu ich wygaśnięcia lub usunięcia. Po wycofaniu zgody aplikacja blokuje dalsze opcjonalne zdarzenia i usuwa dostępne pliki cookies w zakresie swoich możliwości technicznych. Okres przechowywania danych po stronie dostawców GA4 lub Meta zależy od konfiguracji ich usług.",
      ],
    },
    {
      id: "user-rights",
      title: "Prawa osób",
      paragraphs: ["Osobie, której dane dotyczą, przysługuje prawo:"],
      bullets: [
        "dostępu do danych,",
        "sprostowania danych,",
        "usunięcia danych,",
        "ograniczenia przetwarzania,",
        "przenoszenia danych,",
        "wniesienia sprzeciwu,",
        "wycofania zgody w dowolnym momencie — w zakresie przetwarzania opartego na zgodzie — bez wpływu na zgodność z prawem przetwarzania dokonanego przed jej wycofaniem (art. 7 ust. 3 RODO),",
        "wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych.",
      ],
    },
    {
      id: "voluntariness",
      title: "Dobrowolność podania danych",
      paragraphs: [
        "Podanie danych jest dobrowolne, ale niezbędne do utworzenia konta, obsługi profilu firmy, dodawania ofert, dodawania zapytań produkcyjnych, zgłaszania zainteresowania, wysyłania RFQ, obsługi płatności lub kontaktu. Niepodanie wymaganych danych może uniemożliwić korzystanie z wybranych funkcji Serwisu. Udzielenie zgód na opcjonalne cookies analityczne lub marketingowe jest w pełni dobrowolne i nie warunkuje korzystania z podstawowych funkcji Serwisu.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Zautomatyzowane decyzje i profilowanie",
      paragraphs: [
        "Operator nie stosuje zautomatyzowanego podejmowania decyzji, w tym profilowania, które wywoływałoby wobec osoby skutki prawne lub w podobny sposób istotnie na nią wpływało w rozumieniu art. 22 RODO. Opcjonalne narzędzia analityczne lub marketingowe (GA4, Meta Pixel), jeżeli są skonfigurowane w środowisku i zostaną zaakceptowane przez użytkownika, służą wyłącznie celom pomiarowym opisanym w tej Polityce i nie są wykorzystywane do podejmowania zautomatyzowanych decyzji wywołujących skutki prawne lub podobnie istotne skutki.",
      ],
    },
    {
      id: "data-security",
      title: "Bezpieczeństwo danych",
      paragraphs: [
        "Operator stosuje środki organizacyjne i techniczne adekwatne do ryzyka, w tym uwierzytelnianie, kontrolę dostępu, RLS, prywatne buckety Storage oraz ograniczone czasowo signed URLs dla plików. Użytkownik powinien chronić dostęp do konta i nie udostępniać linków do plików osobom nieuprawnionym.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Dane w załącznikach RFQ",
      paragraphs: [
        "Użytkownik nie powinien przesyłać danych nadmiarowych ani dokumentów, których nie ma prawa udostępnić. Użytkownik odpowiada za legalność i uprawnienie do przekazania dokumentacji technicznej, rysunków, specyfikacji, zdjęć oraz innych plików w ramach RFQ.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Kontakt w sprawie usług partnerskich",
      paragraphs: [
        "Dane podane w formularzu kontaktowym mogą być wykorzystywane do obsługi zapytania użytkownika. Jeżeli zapytanie dotyczy usługi partnerskiej, dane mogą zostać przekazane właściwemu partnerowi, na przykład Credos albo LogiMarket, w celu przygotowania odpowiedzi lub ustalenia zakresu współpracy.",
        "Zakres przekazania danych powinien być ograniczony do informacji niezbędnych do obsługi konkretnego zapytania.",
      ],
    },
    {
      id: "policy-changes",
      title: "Zmiany polityki prywatności",
      paragraphs: [
        "Polityka prywatności może być aktualizowana w związku z rozwojem Serwisu, zmianą dostawców, wdrożeniem płatności, zmianami prawa lub doprecyzowaniem procesów przetwarzania danych.",
      ],
    },
  ],
};

const privacyEn: TransitionalPrivacyPolicyDocument = {
  locale: "en",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Data Controller",
      paragraphs: [
        "The controller of personal data processed within the Service is the WolneMoce Operator: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Poland, Tax ID (NIP): 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "GDPR Contact",
      paragraphs: [
        "For personal data protection matters, you may contact the Operator by e-mail at kontakt@wolnemoce.com or by phone at +48 604 904 150.",
      ],
    },
    {
      id: "data-subjects",
      title: "Categories of Data Subjects",
      paragraphs: [
        "Data processing covers categories of persons using the Service or participating in B2B interactions:",
      ],
      bullets: [
        "company owners,",
        "company employees and representatives,",
        "contact persons indicated in RFQ inquiries,",
        "users posting production requests,",
        "users and companies expressing interest in production requests,",
        "company account administrators and operators,",
        "persons reporting violations or contacting the Operator.",
      ],
    },
    {
      id: "data-categories",
      title: "Categories of Data",
      paragraphs: ["Depending on how the Service is used, the following data may be processed:"],
      bullets: [
        "full name, e-mail address, phone number, and job title,",
        "company name, tax ID (NIP), REGON, and company address,",
        "company profile data, industries, services, description, and website,",
        "offer contents, RFQ contents, and contact details in RFQs,",
        "production request contents, including title, industry, service type, need description, order parameters, deadline, general location, preferred region, and budget if provided,",
        "data relating to expressions of interest in a production request, including submission date and limited data of the interested company,",
        "RFQ attachments and file metadata,",
        "technical data, logs, IP address, and device/browser information,",
        "Supabase account identifiers, session data, and technical identifiers such as user_id, company_id, or capacity_request_id,",
        "administrative data, administrator notes, moderation statuses, and rejection reasons where available,",
        "payment data handled by Stripe, if payments are enabled.",
      ],
      afterBulletsParagraphs: [
        "When using company lookup by Polish tax ID (NIP), the Service may process business registry data available in public registers, in particular company name, NIP, REGON, KRS, registered office address, legal form, business status, and PKD codes. This data is used to facilitate company profile completion, registry verification, content moderation, and ensuring Service security and reliability.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Purposes and Legal Bases",
      paragraphs: ["Personal data is processed for the following purposes and on the following legal bases:"],
      bullets: [
        "provision of electronic services and account operation — Art. 6(1)(b) GDPR,",
        "operation of company profiles, offers, industries, service types, user dashboard, RFQs, and production requests — Art. 6(1)(b) GDPR,",
        "handling expressions of interest in production requests and enabling B2B communication between users — Art. 6(1)(b) and Art. 6(1)(f) GDPR,",
        "handling RFQ attachments, private files, and time-limited signed URLs — Art. 6(1)(b) and Art. 6(1)(f) GDPR for security and abuse prevention,",
        "invoicing, accounting, and tax obligations if payments or billing are introduced — Art. 6(1)(c) GDPR,",
        "IT security, technical logs, abuse prevention, moderation, and Service protection — Art. 6(1)(f) GDPR,",
        "establishment, exercise, or defense of legal claims — Art. 6(1)(f) GDPR,",
        "contact, handling reports, complaints, and partner inquiries — Art. 6(1)(b) or Art. 6(1)(f) GDPR depending on context,",
        "optional analytics (Google Analytics 4 — measuring traffic and conversion events in order to evaluate and improve portal operation) and optional marketing (Meta Pixel — measuring the effectiveness of social media campaigns), solely where configured in the deployment environment and following prior explicit user consent — Art. 6(1)(a) GDPR in conjunction with Art. 399 of the Polish Electronic Communications Law (PKE).",
      ],
      afterBulletsParagraphs: [
        "The Service applies the principle of data minimization. Data scope should be limited to information necessary for operating accounts, company profiles, offers, production requests, RFQs, contact, security, and accountability in the B2B portal.",
        "WolneMoce operates in a B2B model. While corporate data of legal persons is not always personal data on its own, in practice personal data of natural persons—including account users, contact persons, sole proprietors, owners, representatives, and company employees—may be processed.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Production Requests, Expressions of Interest, and Data Visibility",
      paragraphs: [
        "In public views of production requests, WolneMoce displays only the information needed to assess the nature of the request, such as title, industry, service type, need description, order parameters, deadline, general location, budget if provided, and public request status.",
        "A public production request view does not reveal the requester's contact details, administrative data, technical identifiers, administrator notes, or private company data. In particular, user e-mail, RFQ e-mail, phone number, contact person details, company_id, user_id, capacity_request_id, administrative data, admin notes, content rejection reasons, and requester contact details remain non-public or protected.",
        "When clicking 'I am interested' on a production request, limited details of the interested company—such as company name, general location, industry, verification status, and submission date—may be shared with the user who published the request to enable evaluating interest and establishing business contact.",
        "The dashboard may display the number of expressions of interest as a counter, while details of interested companies are accessible to a limited extent in a dedicated panel view for the request owner. Contact details are not automatically published publicly. The scope of visible data may depend on profile settings, verification status, and features available at a given time.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Operational Data, Logs, and Internal Platform Analysis",
      paragraphs: [
        "The Service may analyze basic business and operational data originating from the application itself, such as the number of company registrations, published offers, RFQs, moderation statuses, and core account or security events.",
        "This data is used to evaluate platform operation, improve service quality, maintain Service security, and prevent abuse based on the controller's legitimate interest under Art. 6(1)(f) GDPR.",
        "This internal operational analysis of the application is separate from the optional analytics and marketing tools described below and does not rely on optional cookies.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Optional Analytics (GA4), Marketing (Meta Pixel), and UTM Attribution",
      paragraphs: [
        "On WolneMoce (https://www.wolnemoce.com), optional external tools may be activated only when two conditions are met simultaneously: the respective provider identifier is configured in the deployment environment and the user has granted valid explicit consent for the corresponding category in the cookie settings panel (strict opt-in; legal basis: Art. 6(1)(a) GDPR and Art. 399 PKE). This applies to Google Analytics 4 (GA4 — measuring traffic and conversion events to evaluate and improve portal operation, solely after analytics consent) and Meta Pixel (Facebook / Instagram — measuring the effectiveness of social media campaigns, solely after marketing consent). In application code, Google Consent Mode v2 advertising signals (ad_storage, ad_user_data, ad_personalization) remain set to denied; this setting applies exclusively to Google signals in application code and does not determine the configuration of Meta tools.",
        "Automatic UTM campaign attribution in the browser and application layers is temporarily disabled (Safe Mode): the application does not capture new UTM parameters from URLs, does not save new wm_utm entries in the browser, selectively removes accessible legacy wm_utm entries from the browser, and does not display or export historical UTM data in the admin panel. This notice describes the application and browser layers and does not mean automatic deletion of previously stored database records or technical closure of all independent database-layer write paths.",
        "Independently of automatic UTM attribution, users may voluntarily indicate how they heard about the platform during registration or once after signing in to the user dashboard ('How did you hear about us?' / referral_source). Answering is not mandatory, and the survey may be dismissed. Recording the response or dismissal also prevents the survey from being shown again. Data entered in forms, accounts, offers, and RFQs is processed to deliver the B2B service, handle communication, ensure security, and perform moderation rather than via marketing cookies.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Data Recipients and Infrastructure Providers",
      paragraphs: ["Data may be disclosed to entities supporting the operation of the Service, including:"],
      bullets: [
        "Supabase — database, user authentication, Storage, security, and backend infrastructure,",
        "Vercel — application hosting and delivery infrastructure,",
        "Stripe — payments and billing, if enabled,",
        "e-mail and IT service providers,",
        "accounting firm, legal counsel, and advisors,",
        "public authorities where required by law,",
        "Google (in connection with Google Analytics 4) and Meta (in connection with Meta Pixel) — as potential recipients solely if the respective tool is configured in the deployment environment and activated following valid user consent.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce uses technical infrastructure providers essential to operating the platform. One such provider is Supabase, used among others for database operation, user authentication, file storage, security mechanisms, and backend services.",
        "To the extent Supabase processes personal data on behalf of WolneMoce, it acts as a data processor under its Data Processing Addendum and applicable terms of service. Such data may include account data, contact details, registration data, usage data, and data entered by users into the portal.",
        "Supabase may engage sub-processors as required to provide infrastructure services. Where data is transferred outside the European Economic Area, appropriate safeguards—in particular Standard Contractual Clauses—are applied where applicable.",
        "Within the production requests feature, limited details of a company that expressed interest may be visible to the owner of the relevant request in accordance with this Policy. This does not mean public disclosure of contact details or automatic transfer of full company data.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "If payments are enabled, Stripe may handle data necessary for payment processing, invoicing, security, anti-fraud, and 3D Secure. The Operator does not store full card numbers or CVC codes. Depending on the service scope, Stripe may act as an independent controller or processor and may transfer data outside the EEA using appropriate legal safeguards such as Standard Contractual Clauses.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Transfers Outside the EEA",
      paragraphs: [
        "Data may be processed outside the European Economic Area by infrastructure or payment providers. In such cases, appropriate legal mechanisms provided under the GDPR are applied, in particular adequacy decisions, Standard Contractual Clauses, or other instruments under the GDPR.",
      ],
    },
    {
      id: "retention-periods",
      title: "Retention Periods",
      paragraphs: ["Data is retained for periods appropriate to the processing purpose:"],
      bullets: [
        "account data — for the duration of Service use and the applicable limitation period for claims,",
        "invoices and accounting documents — in accordance with tax regulations,",
        "security logs — for the period necessary to ensure security,",
        "RFQs, production requests, expressions of interest, and attachments — for the period needed for service delivery, moderation, security, and legal claims,",
        "The record of the current cookie consent choice (wm_cookie_consent) is stored in the browser for up to 180 days. If consent is changed or withdrawn, this record may be updated. Optional cookies may be stored until they expire or are deleted. Upon withdrawal of consent, the application blocks further optional events and deletes accessible cookies within the limits of its technical capabilities. Data retention periods on the side of GA4 or Meta providers depend on the configuration of their services.",
      ],
    },
    {
      id: "user-rights",
      title: "Data Subject Rights",
      paragraphs: ["A data subject has the right to:"],
      bullets: [
        "access their personal data,",
        "rectify their personal data,",
        "erase their personal data,",
        "restrict processing,",
        "data portability,",
        "object to processing,",
        "withdraw consent at any time — where processing is based on consent — without affecting the lawfulness of processing carried out before its withdrawal (Art. 7(3) GDPR),",
        "lodge a complaint with the President of the Personal Data Protection Office (PUODO) or another competent supervisory authority.",
      ],
    },
    {
      id: "voluntariness",
      title: "Voluntariness of Providing Data",
      paragraphs: [
        "Providing data is voluntary, but necessary to create an account, maintain a company profile, publish offers, post production requests, submit expressions of interest, send RFQs, process payments, or contact the Operator. Failure to provide required data may prevent the use of selected Service features. Granting consent for optional analytics or marketing cookies is entirely voluntary and is not a condition for using core Service features.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Automated Decision-Making and Profiling",
      paragraphs: [
        "The Operator does not engage in automated decision-making, including profiling, that produces legal effects or similarly significantly affects a data subject within the meaning of Art. 22 GDPR. Optional analytics or marketing tools (GA4, Meta Pixel), where configured in the environment and accepted by the user, serve solely the measurement purposes described in this Policy and are not used for automated decisions producing legal or similarly significant effects.",
      ],
    },
    {
      id: "data-security",
      title: "Data Security",
      paragraphs: [
        "The Operator applies organizational and technical safeguards appropriate to risk, including authentication, access control, Row Level Security (RLS), private Storage buckets, and time-limited signed URLs for files. Users should protect access to their account and refrain from sharing file links with unauthorized parties.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Data in RFQ Attachments",
      paragraphs: [
        "Users should not upload excessive data or documents they are not authorized to share. Users are responsible for the lawfulness and authorization to transmit technical documentation, drawings, specifications, photos, and other files within RFQs.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Contact Regarding Partner Services",
      paragraphs: [
        "Data submitted via the contact form may be used to handle the user's inquiry. If the inquiry concerns a partner service, data may be forwarded to the relevant partner, such as Credos or LogiMarket, to prepare a response or determine the scope of cooperation.",
        "The scope of data disclosure should be limited to the information necessary to handle the specific inquiry.",
      ],
    },
    {
      id: "policy-changes",
      title: "Changes to the Privacy Policy",
      paragraphs: [
        "This Privacy Policy may be updated in connection with Service development, changes in providers, payment rollout, legal changes, or clarification of data processing operations.",
      ],
    },
  ],
};

const privacyDe: TransitionalPrivacyPolicyDocument = {
  locale: "de",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Verantwortlicher",
      paragraphs: [
        "Verantwortlicher für die im Dienst verarbeiteten personenbezogenen Daten ist der Betreiber von WolneMoce: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polen, USt-IdNr./NIP: 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "Kontakt in Datenschutzangelegenheiten",
      paragraphs: [
        "In Fragen des Datenschutzes können Sie uns per E-Mail unter kontakt@wolnemoce.com oder telefonisch unter +48 604 904 150 erreichen.",
      ],
    },
    {
      id: "data-subjects",
      title: "Kategorien betroffener Personen",
      paragraphs: [
        "Die Verarbeitung betrifft Kategorien von Personen, die den Dienst nutzen oder in B2B-Beziehungen auftreten:",
      ],
      bullets: [
        "Unternehmensinhaber,",
        "Mitarbeiter und Vertreter von Unternehmen,",
        "Ansprechpartner in RFQ-Anfragen,",
        "Nutzer, die Produktionsanfragen veröffentlichen,",
        "Nutzer und Unternehmen, die Interesse an Produktionsanfragen bekunden,",
        "Administratoren und Bediener von Unternehmensprofilen,",
        "Personen, die Verstöße melden oder den Betreiber kontaktieren.",
      ],
    },
    {
      id: "data-categories",
      title: "Datenkategorien",
      paragraphs: ["Je nach Nutzung des Dienstes können folgende Daten verarbeitet werden:"],
      bullets: [
        "Vor- und Nachname, E-Mail-Adresse, Telefonnummer und Position,",
        "Firmenname, NIP, REGON und Firmenanschrift,",
        "Unternehmensprofildaten, Branchen, Leistungen, Beschreibung und Website,",
        "Angebotsinhalte, RFQ-Inhalte und Kontaktdaten in RFQs,",
        "Inhalte von Produktionsanfragen, darunter Titel, Branche, Leistungsart, Bedarfsbeschreibung, Auftragsparameter, Termin, allgemeiner Standort, bevorzugte Region und ggf. Budget,",
        "Daten zu Interessenbekundungen bei Produktionsanfragen einschließlich Datum und begrenzter Unternehmensangaben,",
        "RFQ-Anhänge und Dateimetadaten,",
        "technische Daten, Protokolle, IP-Adresse sowie Geräte- und Browserinformationen,",
        "Supabase-Kontokennungen, Sitzungsdaten und technische Kennungen wie user_id, company_id oder capacity_request_id,",
        "Verwaltungsdaten, Administratornotizen, Moderationsstatus und Ablehnungsgründe, sofern verfügbar,",
        "Zahlungsdaten über Stripe, sofern Zahlungen aktiviert werden.",
      ],
      afterBulletsParagraphs: [
        "Bei Nutzung der Funktion zum Abruf von Unternehmensdaten anhand der NIP-Nummer kann der Dienst öffentlich zugängliche Registerdaten verarbeiten, insbesondere Firmenname, NIP, REGON, KRS, Sitzanschrift, Rechtsform, Tätigkeitsstatus und PKD-Codes. Diese Daten dienen der Erleichterung der Profilvervollständigung, der Registerprüfung, der Inhaltsmoderation sowie der Sicherheit und Vertrauenswürdigkeit des Dienstes.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Zwecke und Rechtsgrundlagen",
      paragraphs: ["Personenbezogene Daten werden zu folgenden Zwecken und auf folgenden Rechtsgrundlagen verarbeitet:"],
      bullets: [
        "Erbringung elektronischer Dienste und Kontoverwaltung – Art. 6 Abs. 1 lit. b DSGVO,",
        "Betrieb von Unternehmensprofilen, Angeboten, Branchen, Leistungsarten, Nutzerbereich, RFQs und Produktionsanfragen – Art. 6 Abs. 1 lit. b DSGVO,",
        "Bearbeitung von Interessenbekundungen an Produktionsanfragen und Ermöglichung der B2B-Kommunikation zwischen Nutzern – Art. 6 Abs. 1 lit. b und Art. 6 Abs. 1 lit. f DSGVO,",
        "Verarbeitung von RFQ-Anhängen, privaten Dateien und zeitlich begrenzten Signed URLs – Art. 6 Abs. 1 lit. b und Art. 6 Abs. 1 lit. f DSGVO für Sicherheit und Missbrauchsprävention,",
        "Rechnungsstellung, Buchhaltung und steuerliche Pflichten, sofern Zahlungen oder Abrechnungen aktiviert werden – Art. 6 Abs. 1 lit. c DSGVO,",
        "IT-Sicherheit, technische Protokolle, Missbrauchsprävention, Moderation und Schutz des Dienstes – Art. 6 Abs. 1 lit. f DSGVO,",
        "Geltendmachung, Ausübung und Verteidigung von Rechtsansprüchen – Art. 6 Abs. 1 lit. f DSGVO,",
        "Kontakt, Bearbeitung von Meldungen, Beschwerden und Partneranfragen – Art. 6 Abs. 1 lit. b oder lit. f DSGVO je nach Sachverhalt,",
        "optionale Analyse (Google Analytics 4 – Messung von Traffic und Konversionsereignissen zur Bewertung und Verbesserung des Portals) sowie optionales Marketing (Meta Pixel – Messung der Wirksamkeit von Social-Media-Kampagnen), ausschließlich bei Konfiguration in der Bereitstellungsumgebung und nach vorheriger ausdrücklicher Einwilligung – Art. 6 Abs. 1 lit. a DSGVO i. V. m. Art. 399 des polnischen Gesetzes über elektronische Kommunikation (PKE).",
      ],
      afterBulletsParagraphs: [
        "Der Dienst wendet den Grundsatz der Datenminimierung an. Der Datenumfang ist auf Informationen zu beschränken, die für Konto, Unternehmensprofil, Angebote, Produktionsanfragen, RFQs, Kontakt, Sicherheit und Nachvollziehbarkeit im B2B-Portal erforderlich sind.",
        "WolneMoce arbeitet im B2B-Modell. Daten juristischer Personen sind nicht stets personenbezogene Daten, in der Praxis können jedoch personenbezogene Daten natürlicher Personen – darunter Kontonutzer, Ansprechpartner, Einzelunternehmer, Inhaber, Vertreter und Mitarbeiter – verarbeitet werden.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Produktionsanfragen, Interessenbekundungen und Datensichtbarkeit",
      paragraphs: [
        "In öffentlichen Ansichten von Produktionsanfragen zeigt WolneMoce nur die zur fachlichen Einordnung erforderlichen Angaben, wie Titel, Branche, Leistungsart, Bedarfsbeschreibung, Auftragsparameter, Termin, allgemeiner Standort, ggf. Budget sowie den öffentlichen Status der Anfrage.",
        "Die öffentliche Ansicht legt keine Kontaktdaten des Auftraggebers, keine Verwaltungsdaten, keine technischen Kennungen, keine Administratornotizen und keine privaten Firmendaten offen. Nicht öffentlich oder geschützt sind insbesondere Nutzer-E-Mail, RFQ-E-Mail, Telefonnummer, Ansprechpartner, company_id, user_id, capacity_request_id, Verwaltungsdaten, Admin-Notizen, Ablehnungsgründe sowie Kontaktdaten des Auftraggebers.",
        "Klickt ein Unternehmen bei einer Produktionsanfrage auf „Ich bin interessiert“, können begrenzte Angaben des interessierten Unternehmens – wie Firmenname, allgemeiner Standort, Branche, Verifizierungsstatus und Datum der Interessenbekundung – dem Ersteller der Anfrage zur geschäftlichen Prüfung und möglichen Kontaktaufnahme bereitgestellt werden.",
        "Das Dashboard kann die Anzahl der Interessenbekundungen als Zähler anzeigen, während Details interessierter Unternehmen in begrenztem Umfang in einer dedizierten Ansicht für den Anfrageinhaber verfügbar sind. Kontaktdaten werden nicht automatisch öffentlich freigegeben; der Umfang hängt von Profileinstellungen, Verifizierungsstatus und verfügbaren Funktionen ab.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Betriebsdaten, Protokolle und interne Plattformanalyse",
      paragraphs: [
        "Der Dienst kann grundlegende Geschäfts- und Betriebsdaten aus der Anwendung selbst auswerten, wie Anzahl der Unternehmensregistrierungen, eingestellte Angebote, RFQ-Anfragen, Moderationsstatus sowie Konto- und Sicherheitsereignisse.",
        "Diese Daten dienen der Bewertung des Plattformbetriebs, der Qualitätsverbesserung, der Sicherheit des Dienstes und der Missbrauchsprävention auf Grundlage des berechtigten Interesses nach Art. 6 Abs. 1 lit. f DSGVO.",
        "Diese interne Betriebsanalyse der Anwendung ist getrennt von den nachstehend beschriebenen optionalen Analyse- und Marketingtools zu betrachten und stützt sich nicht auf optionale Cookies.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Optionale Analyse (GA4), Marketing (Meta Pixel) und UTM-Attribution",
      paragraphs: [
        "Auf WolneMoce (https://www.wolnemoce.com) können optionale externe Tools nur bei gleichzeitiger Erfüllung zweier Voraussetzungen aktiviert werden: Konfiguration der jeweiligen Anbieter-ID in der Bereitstellungsumgebung sowie wirksame ausdrückliche Einwilligung des Nutzers für die jeweilige Kategorie in den Cookie-Einstellungen (Strict-Opt-in; Rechtsgrundlage: Art. 6 Abs. 1 lit. a DSGVO und Art. 399 PKE). Dies betrifft Google Analytics 4 (GA4 – Messung von Traffic und Konversionsereignissen zur Bewertung und Verbesserung des Portals, nur nach Analyse-Einwilligung) sowie Meta Pixel (Facebook / Instagram – Messung der Wirksamkeit von Social-Media-Kampagnen, nur nach Marketing-Einwilligung). Im Anwendungscode bleiben Google-Consent-Mode-v2-Werbesignale (ad_storage, ad_user_data, ad_personalization) auf denied gesetzt; diese Einstellung gilt ausschließlich für Google-Signale im Anwendungscode und trifft keine Aussage über die Konfiguration von Meta-Tools.",
        "Die automatische UTM-Kampagnenattribution in der Browser- und Anwendungsschicht ist vorübergehend deaktiviert (Safe Mode): Die Anwendung erfasst keine neuen UTM-Parameter aus URLs, speichert keine neuen wm_utm-Einträge im Browser, löscht zugängliche historische wm_utm-Einträge selektiv im Browser und zeigt oder exportiert keine historischen UTM-Daten im Admin-Bereich. Dieser Hinweis bezieht sich auf die Anwendungs- und Browserschicht und bedeutet weder eine automatische Löschung früher gespeicherter Datenbankeinträge noch eine technische Schließung aller unabhängigen Schreibpfade auf Datenbankebene.",
        "Unabhängig von der automatischen UTM-Attribution kann der Nutzer bei der Registrierung oder einmalig nach der Anmeldung im Benutzerbereich freiwillig angeben, wie er auf das Portal aufmerksam geworden ist (referral_source). Die Beantwortung ist nicht verpflichtend und die Umfrage kann übersprungen werden. Die Speicherung der Antwort oder des Überspringens dient auch dazu, ein erneutes Anzeigen der Umfrage zu verhindern. Angaben in Formularen, Konten, Angeboten und RFQs werden zur Erbringung des B2B-Dienstes, für Kontakt, Sicherheit und Moderation verarbeitet und nicht über Marketing-Cookies erhoben.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Datenempfänger und Infrastrukturanbieter",
      paragraphs: ["Daten können an Stellen übermittelt werden, die den Betrieb des Dienstes unterstützen, darunter:"],
      bullets: [
        "Supabase – Datenbank, Nutzerauthentifizierung, Storage, Sicherheit und Backend-Dienste,",
        "Vercel – Hosting und Anwendungsinfrastruktur,",
        "Stripe – Zahlungen und Abrechnung, sofern aktiviert,",
        "E-Mail- und IT-Dienstleister,",
        "Steuerberatung, Rechtsberatung und Berater,",
        "Behörden, soweit gesetzlich vorgeschrieben,",
        "Google (im Zusammenhang mit Google Analytics 4) sowie Meta (im Zusammenhang mit Meta Pixel) – als potenzielle Empfänger ausschließlich dann, wenn das jeweilige Tool in der Bereitstellungsumgebung konfiguriert ist und nach wirksamer Einwilligung aktiviert wird.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce nutzt für den Betrieb des Portals erforderliche technische Infrastrukturanbieter. Einer dieser Anbieter ist Supabase, u. a. für Datenbank, Nutzerauthentifizierung, Dateispeicherung, Sicherheitsmechanismen und Backend-Dienste.",
        "Soweit Supabase personenbezogene Daten im Auftrag von WolneMoce verarbeitet, handelt Supabase als Auftragsverarbeiter auf Grundlage eines Data Processing Addendum und der geltenden Nutzungsbedingungen. Dies kann insbesondere Konto-, Kontakt-, Registrierungs-, Nutzungs- sowie vom Nutzer eingegebene Daten umfassen.",
        "Supabase kann Unterauftragsverarbeiter einsetzen, soweit dies für Infrastrukturleistungen erforderlich ist. Bei Datenübermittlungen außerhalb des Europäischen Wirtschaftsraums werden geeignete Datenschutzgarantien, insbesondere Standardvertragsklauseln, angewendet, sofern einschlägig.",
        "Im Rahmen der Produktionsanfragen können begrenzte Angaben eines interessierten Unternehmens für den jeweiligen Anfrageinhaber gemäß dieser Datenschutzerklärung sichtbar sein. Dies bedeutet keine öffentliche Freigabe von Kontaktdaten und keine automatische Weitergabe vollständiger Unternehmensdaten.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "Sofern Zahlungen aktiviert werden, kann Stripe die für Zahlungen, Rechnungsstellung, Sicherheit, Betrugsprävention und 3D Secure erforderlichen Daten verarbeiten. Der Betreiber speichert keine vollständigen Kartennummern oder CVC-Codes. Je nach Leistungsumfang kann Stripe als eigenständiger Verantwortlicher oder als Auftragsverarbeiter handeln und Daten unter Anwendung geeigneter Rechtsmechanismen wie Standardvertragsklauseln außerhalb des EWR übermitteln.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Datenübermittlung außerhalb des EWR",
      paragraphs: [
        "Daten können durch Infrastruktur- oder Zahlungsdienstleister außerhalb des Europäischen Wirtschaftsraums verarbeitet werden. In solchen Fällen werden geeignete Rechtsmechanismen nach der DSGVO angewendet, insbesondere Angemessenheitsbeschlüsse, Standardvertragsklauseln oder andere Instrumente der DSGVO.",
      ],
    },
    {
      id: "retention-periods",
      title: "Speicherdauer",
      paragraphs: ["Daten werden für einen dem Verarbeitungszweck angemessenen Zeitraum gespeichert:"],
      bullets: [
        "Kontodaten – für die Dauer der Nutzung des Dienstes sowie gesetzliche Verjährungsfristen,",
        "Rechnungen und Buchhaltungsunterlagen – gemäß steuerrechtlichen Vorschriften,",
        "Sicherheitsprotokolle – für den zur Gewährleistung der Sicherheit erforderlichen Zeitraum,",
        "RFQs, Produktionsanfragen, Interessenbekundungen und Anhänge – für den zur Leistungserbringung, Moderation, Sicherheit und Rechtsverfolgung erforderlichen Zeitraum,",
        "Die Speicherung der aktuellen Cookie-Einwilligungsauswahl (wm_cookie_consent) erfolgt im Browser für maximal 180 Tage. Bei einer Änderung oder einem Widerruf der Einwilligung kann dieser Eintrag aktualisiert werden. Optionale Cookies können bis zu ihrem Ablauf oder ihrer Löschung gespeichert bleiben. Nach dem Widerruf der Einwilligung blockiert die Anwendung weitere optionale Ereignisse und löscht zugängliche Cookies im Rahmen ihrer technischen Möglichkeiten. Die Speicherdauer aufseiten der Anbieter GA4 oder Meta hängt von der Konfiguration ihrer Dienste ab.",
      ],
    },
    {
      id: "user-rights",
      title: "Rechte betroffener Personen",
      paragraphs: ["Betroffene Personen haben das Recht auf:"],
      bullets: [
        "Auskunft über die verarbeiteten Daten,",
        "Berichtigung der Daten,",
        "Löschung der Daten,",
        "Einschränkung der Verarbeitung,",
        "Datenübertragbarkeit,",
        "Widerspruch gegen die Verarbeitung,",
        "Widerruf einer erteilten Einwilligung jederzeit – soweit die Verarbeitung auf einer Einwilligung beruht – ohne dass die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung berührt wird (Art. 7 Abs. 3 DSGVO),",
        "Beschwerde beim Präsidenten der polnischen Datenschutzbehörde (PUODO) oder einer anderen zuständigen Aufsichtsbehörde.",
      ],
    },
    {
      id: "voluntariness",
      title: "Freiwilligkeit der Datenangabe",
      paragraphs: [
        "Die Angabe von Daten ist freiwillig, jedoch erforderlich für Kontoerstellung, Unternehmensprofil, Angebote, Produktionsanfragen, Interessenbekundungen, RFQs, Zahlungen oder Kontaktaufnahme. Werden erforderliche Daten nicht angegeben, können ausgewählte Funktionen nicht genutzt werden. Einwilligungen in optionale Analyse- oder Marketing-Cookies sind vollständig freiwillig und keine Voraussetzung für die Nutzung der Grundfunktionen.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Automatisierte Entscheidungen und Profiling",
      paragraphs: [
        "Der Betreiber setzt keine automatisierte Entscheidungsfindung einschließlich Profiling ein, die gegenüber einer Person rechtliche Wirkung entfaltet oder sie in ähnlicher Weise erheblich beeinträchtigt im Sinne von Art. 22 DSGVO. Optionale Analyse- oder Marketingtools (GA4, Meta Pixel) dienen – sofern in der Umgebung konfiguriert und vom Nutzer akzeptiert – ausschließlich den in dieser Richtlinie beschriebenen Messzwecken und nicht automatisierten Entscheidungen mit rechtlicher oder ähnlich erheblicher Wirkung.",
      ],
    },
    {
      id: "data-security",
      title: "Datensicherheit",
      paragraphs: [
        "Der Betreiber setzt dem Risiko angemessene organisatorische und technische Maßnahmen ein, darunter Authentifizierung, Zugriffskontrolle, RLS, private Storage-Buckets sowie zeitlich begrenzte Signed URLs für Dateien. Der Nutzer sollte den Kontozugang schützen und Dateilinks nicht an Unbefugte weitergeben.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Daten in RFQ-Anhängen",
      paragraphs: [
        "Der Nutzer sollte keine überschüssigen Daten oder Dokumente übermitteln, zu deren Weitergabe er nicht berechtigt ist. Der Nutzer ist verantwortlich für die Rechtmäßigkeit und Berechtigung zur Übermittlung technischer Dokumentationen, Zeichnungen, Spezifikationen, Fotos und sonstiger Dateien im Rahmen von RFQs.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Kontakt zu Partnerleistungen",
      paragraphs: [
        "Daten aus dem Kontaktformular können zur Bearbeitung der Anfrage verwendet werden. Betrifft eine Anfrage eine Partnerleistung, können die Daten an den jeweiligen Partner, zum Beispiel Credos oder LogiMarket, zur Beantwortung oder Abstimmung der Zusammenarbeit weitergeleitet werden.",
        "Der Umfang der Weitergabe ist auf die für die Bearbeitung der konkreten Anfrage erforderlichen Informationen zu beschränken.",
      ],
    },
    {
      id: "policy-changes",
      title: "Änderungen der Datenschutzerklärung",
      paragraphs: [
        "Diese Datenschutzerklärung kann im Zusammenhang mit der Weiterentwicklung des Dienstes, Anbieterwechseln, der Einführung von Zahlungen, Gesetzesänderungen oder der Präzisierung von Verarbeitungsprozessen aktualisiert werden.",
      ],
    },
  ],
};

const privacyUk: TransitionalPrivacyPolicyDocument = {
  locale: "uk",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Адміністратор даних",
      paragraphs: [
        "Адміністратором персональних даних, що обробляються в Сервісі, є Оператор WolneMoce: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Польща, NIP: 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "Контакт з питань RODO / GDPR",
      paragraphs: [
        "З питань захисту персональних даних можна звертатися на електронну пошту kontakt@wolnemoce.com або за телефоном +48 604 904 150.",
      ],
    },
    {
      id: "data-subjects",
      title: "Категорії суб’єктів даних",
      paragraphs: [
        "Обробка стосується категорій осіб, які користуються Сервісом або виступають у відносинах B2B:",
      ],
      bullets: [
        "власники компаній,",
        "працівники і представники компаній,",
        "контактні особи, зазначені в запитах RFQ,",
        "користувачі, які додають виробничі запити,",
        "користувачі та компанії, які заявляють про зацікавленість у виробничих запитах,",
        "адміністратори та оператори корпоративних облікових записів,",
        "особи, які повідомляють про порушення або звертаються до Оператора.",
      ],
    },
    {
      id: "data-categories",
      title: "Категорії даних",
      paragraphs: ["Залежно від способу користування Сервісом можуть оброблятися:"],
      bullets: [
        "ім’я та прізвище, електронна пошта, телефон і посада,",
        "назва компанії, NIP, REGON та адреса компанії,",
        "дані профілю компанії, галузі, послуги, опис і вебсайт,",
        "зміст пропозицій, зміст RFQ та контактні дані в RFQ,",
        "зміст виробничих запитів, зокрема назва, галузь, вид послуги, опис потреби, параметри замовлення, строк, загальна локація, бажаний регіон і бюджет, якщо вказано,",
        "дані заявок про зацікавленість у виробничому запиті, зокрема дата подання та обмежені дані зацікавленої компанії,",
        "вкладення RFQ та метадані файлів,",
        "технічні дані, логи, IP-адреса, інформація про пристрій і браузер,",
        "ідентифікатори облікового запису Supabase, дані сесії та технічні ідентифікатори, такі як user_id, company_id або capacity_request_id,",
        "адміністративні дані, нотатки адміністратора, статуси модерації та причини відхилення, якщо функція доступна,",
        "платіжні дані, що обробляються Stripe, якщо платежі будуть впроваджені.",
      ],
      afterBulletsParagraphs: [
        "У разі використання функції отримання даних компанії за номером NIP Сервіс може обробляти реєстрові дані підприємця або компанії з публічних реєстрів, зокрема назву компанії, NIP, REGON, KRS, адресу місцезнаходження, організаційно-правову форму, статус діяльності та коди PKD. Ці дані використовуються для полегшення заповнення профілю компанії, перевірки реєстрових даних, модерації контенту та забезпечення безпеки й надійності Сервісу.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Цілі та правові підстави",
      paragraphs: ["Персональні дані обробляються з такими цілями та на таких правових підставах:"],
      bullets: [
        "надання електронних послуг та обслуговування облікового запису — ст. 6 ч. 1 п. b RODO,",
        "обслуговування профілю компанії, пропозицій, галузей, видів послуг, панелі користувача, запитів RFQ та виробничих запитів — ст. 6 ч. 1 п. b RODO,",
        "обслуговування заявок про зацікавленість виробничими запитами та забезпечення B2B-комунікації між користувачами — ст. 6 ч. 1 п. b та ст. 6 ч. 1 п. f RODO,",
        "обробка вкладень RFQ, приватних файлів і тимчасових signed URLs — ст. 6 ч. 1 п. b та ст. 6 ч. 1 п. f RODO у сфері безпеки та запобігання зловживанням,",
        "виставлення рахунків, бухгалтерія та податкові обов’язки, якщо платежі або розрахунки будуть запущені — ст. 6 ч. 1 п. c RODO,",
        "IT-безпека, технічні логи, запобігання зловживанням, модерація та захист Сервісу — ст. 6 ч. 1 п. f RODO,",
        "встановлення, пред’явлення та захист правових вимог — ст. 6 ч. 1 п. f RODO,",
        "контакт, обробка звернень, скарг і партнерських запитів — ст. 6 ч. 1 п. b або п. f RODO залежно від контексту справи,",
        "опціональна аналітика (Google Analytics 4 — вимірювання трафіку та конверсійних подій для оцінки й покращення роботи порталу) та опціональний маркетинг (Meta Pixel — вимірювання ефективності кампаній у соціальних мережах), виключно у разі їх налаштування у середовищі розгортання та після попередньої явної згоди користувача — ст. 6 ч. 1 п. a RODO у зв’язку зі ст. 399 польського Закону про електронні комунікації (PKE).",
      ],
      afterBulletsParagraphs: [
        "Сервіс застосовує принцип мінімізації даних. Обсяг даних має обмежуватися інформацією, необхідною для роботи облікового запису, профілю компанії, пропозицій, виробничих запитів, RFQ, контакту, безпеки та підзвітності дій на B2B-порталі.",
        "WolneMoce працює в моделі B2B. Дані юридичних осіб самі по собі не завжди є персональними даними, однак на практиці можуть оброблятися персональні дані фізичних осіб — користувачів облікових записів, контактних осіб, фізичних осіб-підприємців, власників, представників і працівників компаній.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Виробничі запити, зацікавленість та видимість даних",
      paragraphs: [
        "У публічних переглядах виробничих запитів WolneMoce показує лише інформацію, потрібну для оцінки характеру запиту: назву, галузь, вид послуги, опис потреби, параметри замовлення, строк, загальну локацію, бюджет (якщо вказано) та інформацію про публічний статус запиту.",
        "Публічний перегляд виробничого запиту не розкриває контактних даних замовника, адміністративних даних, технічних ідентифікаторів, нотаток адміністратора чи приватних даних компанії. Непублічними або захищеними можуть бути, зокрема: електронна пошта користувача, пошта для RFQ, телефон, дані контактної особи, company_id, user_id, capacity_request_id, адміністративні дані, нотатки адміна, причина відхилення контенту та контактні дані замовника.",
        "Після натискання «Я зацікавлений» біля виробничого запиту обмежені дані зацікавленої компанії — назва компанії, загальна локація, галузь, статус верифікації та дата подання заявки — можуть бути надані користувачу, який опублікував запит, для оцінки інтересу та можливого встановлення ділового контакту.",
        "Панель може відображати кількість зацікавлень як лічильник, тоді як деталі зацікавлених компаній доступні в обмеженому обсязі у спеціальному перегляді панелі власника запиту. Контактні дані не розкриваються публічно автоматично. Обсяг видимих даних може залежати від налаштувань профілю, статусу верифікації та доступних функцій.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Операційні дані, логи та внутрішній аналіз роботи платформи",
      paragraphs: [
        "Сервіс може аналізувати базові бізнес- та операційні дані, що походять із роботи самої програми, такі як кількість реєстрацій компаній, кількість доданих пропозицій, кількість запитів RFQ, статуси модерації та базові події облікового запису і безпеки.",
        "Ці дані використовуються для оцінки роботи платформи, підвищення якості послуг, забезпечення безпеки Сервісу та протидії зловживанням на підставі законного інтересу адміністратора, тобто ст. 6 ч. 1 п. f RODO.",
        "Сам внутрішній операційний аналіз застосунку є окремим від опціональних аналітичних і маркетингових інструментів, описаних нижче, і не спирається на опціональні файли cookies.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Опціональна аналітика (GA4), маркетинг (Meta Pixel) та атрибуція UTM",
      paragraphs: [
        "На сайті WolneMoce (https://www.wolnemoce.com) опціональні зовнішні інструменти можуть запускатися виключно за одночасного виконання двох умов: налаштування відповідного ідентифікатора постачальника у середовищі розгортання та надання користувачем чинної явної згоди для відповідної категорії в панелі налаштувань cookies (принцип strict opt-in; правова підстава: ст. 6 ч. 1 п. a RODO та ст. 399 PKE). Це стосується Google Analytics 4 (GA4 — вимірювання трафіку та конверсійних подій для оцінки й покращення роботи порталу, виключно за аналітичної згоди) та Meta Pixel (Facebook / Instagram — вимірювання ефективності кампаній у соціальних мережах, виключно за маркетингової згоди). У коді застосунку рекламні сигнали Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) залишаються встановленими на denied; це налаштування стосується виключно сигналів Google у коді застосунку і не визначає конфігурацію інструментів Meta.",
        "Автоматична атрибуція кампаній UTM на рівні браузера та застосунку тимчасово вимкнена (Safe Mode): застосунок не перехоплює нові параметри UTM з URL, не створює нових записів wm_utm у браузері, вибірково видаляє доступні історичні записи wm_utm із браузера та не відображає і не експортує історичні дані UTM в адміністративній панелі. Це повідомлення стосується рівня застосунку та браузера і не означає автоматичного видалення раніше збережених записів у базі даних або технічного закриття всіх незалежних шляхів запису на рівні бази даних.",
        "Незалежно від автоматичної атрибуції UTM користувач може під час реєстрації або одноразово після входу в панель користувача добровільно вказати джерело інформації про сервіс (анкета «Звідки ви про нас дізналися?» / referral_source). Надання відповіді не є обов’язковим, а опитування можна пропустити. Збереження відповіді або інформації про пропуск також використовується для запобігання повторному показу опитування. Дані, подані у формах, облікових записах, пропозиціях і RFQ, обробляються для надання B2B-послуги, контакту, безпеки та модерації, а не через маркетингові cookies.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Одержувачі даних та постачальники інфраструктури",
      paragraphs: ["Дані можуть передаватися суб’єктам, що підтримують роботу Сервісу, зокрема:"],
      bullets: [
        "Supabase — інфраструктура бази даних, автентифікації користувачів, Storage, безпеки та бекенд-послуг,",
        "Vercel — хостинг та інфраструктура застосунку,",
        "Stripe — платежі та розрахунки, якщо будуть впроваджені,",
        "постачальники електронної пошти та IT-інструментів,",
        "бухгалтерське бюро, юридична фірма та радники,",
        "державні органи, якщо цього вимагає законодавство,",
        "Google (у зв’язку з Google Analytics 4) та Meta (у зв’язку з Meta Pixel) — як потенційні одержувачі виключно у разі налаштування відповідного інструмента у середовищі розгортання та його запуску після чинної згоди користувача.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce користується послугами постачальників технічної інфраструктури, необхідної для роботи порталу. Одним із таких постачальників є Supabase, що використовується зокрема для бази даних, автентифікації користувачів, зберігання файлів, механізмів безпеки та бекенд-послуг.",
        "У межах обробки персональних даних від імені WolneMoce Supabase діє як обробник на підставі Data Processing Addendum та відповідних умов надання послуг. Дані можуть охоплювати зокрема дані облікового запису, контактні, реєстраційні дані, дані використання та дані, введені користувачами на порталі.",
        "Supabase може залучати подальших обробників у межах, необхідних для надання інфраструктурних послуг. У разі передачі даних за межі Європейської економічної зони застосовуються належні механізми захисту даних, зокрема Стандартні договірні положення, якщо вони застосовні.",
        "У межах функції виробничих запитів обмежені дані компанії, яка заявила про зацікавленість, можуть бути видимі власнику відповідного запиту згідно з цією Політикою. Це не означає публічного розкриття контактних даних чи автоматичної передачі повних даних компанії.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "Якщо платежі будуть впроваджені, Stripe може обробляти дані, необхідні для оплати, виставлення рахунків, безпеки, протидії шахрайству та 3D Secure. Оператор не зберігає повних номерів карток чи кодів CVC. Залежно від обсягу послуги Stripe може діяти як незалежний адміністратор або обробник і передавати дані за межі ЄЕЗ із застосуванням належних правових механізмів, таких як стандартні договірні положення.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Передача даних за межі ЄЕЗ",
      paragraphs: [
        "Дані можуть оброблятися за межами Європейської економічної зони постачальниками інфраструктури або платежів. У такому разі застосовуються належні правові механізми, зокрема рішення про належний рівень захисту, стандартні договірні положення або інші інструменти, передбачені RODO.",
      ],
    },
    {
      id: "retention-periods",
      title: "Строк зберігання",
      paragraphs: ["Дані зберігаються протягом строку, відповідного до мети обробки:"],
      bullets: [
        "дані облікового запису — протягом користування Сервісом та строку позовної давності,",
        "рахунки та бухгалтерські документи — відповідно до податкових правил,",
        "логи безпеки — протягом строку, необхідного для забезпечення безпеки,",
        "RFQ, виробничі запити, заявки про зацікавленість та вкладення — протягом строку, потрібного для надання послуги, модерації, безпеки та вимог,",
        "Запис поточного вибору згоди на cookies (wm_cookie_consent) зберігається в браузері максимум 180 днів. У разі зміни або відкликання згоди цей запис може бути оновлено. Опціональні файли cookies можуть зберігатися до закінчення строку їх дії або видалення. Після відкликання згоди застосунок блокує подальші опціональні події та видаляє доступні файли cookies у межах своїх технічних можливостей. Строк зберігання даних на боці постачальників GA4 або Meta залежить від конфігурації їхніх сервісів.",
      ],
    },
    {
      id: "user-rights",
      title: "Права суб’єктів даних",
      paragraphs: ["Особі, якої стосуються дані, належить право на:"],
      bullets: [
        "доступ до даних,",
        "виправлення даних,",
        "видалення даних,",
        "обмеження обробки,",
        "перенесення даних,",
        "подання заперечення,",
        "відкликання згоди в будь-який момент — у межах обробки на підставі згоди — без впливу на законність обробки, здійсненої до її відкликання (ст. 7 ч. 3 RODO),",
        "подання скарги до Голови Управління із захисту персональних даних (PUODO) або іншого компетентного наглядового органу.",
      ],
    },
    {
      id: "voluntariness",
      title: "Добровільність надання даних",
      paragraphs: [
        "Надання даних є добровільним, але необхідним для створення облікового запису, ведення профілю компанії, додавання пропозицій і виробничих запитів, подання заявок про зацікавленість, надсилання RFQ, обслуговування платежів або контакту. Ненадання необхідних даних може унеможливити користування окремими функціями Сервісу. Надання згоди на опціональні аналітичні або маркетингові cookies є повністю добровільним і не є умовою користування основними функціями Сервісу.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Автоматизовані рішення та профілювання",
      paragraphs: [
        "Оператор не застосовує автоматизованого прийняття рішень, включно з профілюванням, яке викликало б юридичні наслідки щодо особи або подібним чином істотно впливало на неї в розумінні ст. 22 RODO. Опціональні аналітичні або маркетингові інструменти (GA4, Meta Pixel), якщо вони налаштовані в середовищі та прийняті користувачем, слугують виключно цілям вимірювання, описаним у цій Політиці, і не використовуються для автоматизованих рішень із юридичними або подібними істотними наслідками.",
      ],
    },
    {
      id: "data-security",
      title: "Безпека даних",
      paragraphs: [
        "Оператор застосовує організаційні та технічні заходи, адекватні до ризику, зокрема автентифікацію, контроль доступу, RLS, приватні бакети Storage та обмежені в часі signed URLs для файлів. Користувач повинен захищати доступ до облікового запису та не передавати посилання на файли стороннім особам.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Дані у вкладеннях RFQ",
      paragraphs: [
        "Користувач не повинен надсилати надлишкові дані або документи, які не має права розголошувати. Користувач відповідає за законність і право передачі технічної документації, креслень, специфікацій, фотографій та інших файлів у межах RFQ.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Контакт щодо партнерських послуг",
      paragraphs: [
        "Дані, подані в контактній формі, можуть використовуватися для обробки звернення користувача. Якщо звернення стосується партнерської послуги, дані можуть бути передані відповідному партнеру, наприклад Credos або LogiMarket, для підготовки відповіді або узгодження обсягу співпраці.",
        "Обсяг передачі даних має бути обмежений інформацією, необхідною для обробки конкретного звернення.",
      ],
    },
    {
      id: "policy-changes",
      title: "Зміни політики конфіденційності",
      paragraphs: [
        "Політика конфіденційності може оновлюватися у зв’язку з розвитком Сервісу, зміною постачальників, впровадженням платежів, змінами законодавства або уточненням процесів обробки даних.",
      ],
    },
  ],
};

const privacyEs: TransitionalPrivacyPolicyDocument = {
  locale: "es",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Responsable del tratamiento",
      paragraphs: [
        "El responsable del tratamiento de los datos personales en el Servicio es el Operador de WolneMoce: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polonia, NIP: 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "Contacto en materia de RGPD",
      paragraphs: [
        "Para asuntos relacionados con la protección de datos personales puede contactar por correo electrónico en kontakt@wolnemoce.com o por teléfono en +48 604 904 150.",
      ],
    },
    {
      id: "data-subjects",
      title: "Categorías de interesados",
      paragraphs: ["El tratamiento abarca las categorías de personas que utilizan el Servicio o participan en relaciones B2B:"],
      bullets: [
        "propietarios de empresas,",
        "empleados y representantes de empresas,",
        "personas de contacto indicadas en solicitudes RFQ,",
        "usuarios que publican solicitudes de producción,",
        "usuarios y empresas que expresan interés en solicitudes de producción,",
        "administradores y operadores de cuentas empresariales,",
        "personas que comunican infracciones o contactan con el Operador.",
      ],
    },
    {
      id: "data-categories",
      title: "Categorías de datos",
      paragraphs: ["Según el uso del Servicio, pueden tratarse los siguientes datos:"],
      bullets: [
        "nombre y apellidos, correo electrónico, teléfono y cargo,",
        "nombre de la empresa, NIP, REGON y dirección comercial,",
        "datos del perfil de empresa, sectores, servicios, descripción y sitio web,",
        "contenido de ofertas, solicitudes RFQ y datos de contacto en RFQ,",
        "contenido de solicitudes de producción, incluidos título, sector, tipo de servicio, descripción de la necesidad, parámetros del encargo, plazo, ubicación general, región preferida y presupuesto si se indica,",
        "datos de manifestaciones de interés en solicitudes de producción, incluida la fecha de envío y datos limitados de la empresa interesada,",
        "archivos adjuntos de RFQ y metadatos de archivos,",
        "datos técnicos, registros, dirección IP e información del dispositivo y navegador,",
        "identificadores de cuenta de Supabase, datos de sesión e identificadores técnicos como user_id, company_id o capacity_request_id,",
        "datos administrativos, notas del administrador, estados de moderación y motivos de rechazo si la función está disponible,",
        "datos de pago gestionados por Stripe si se implementan pagos.",
      ],
      afterBulletsParagraphs: [
        "Al utilizar la función de obtención de datos de empresa mediante el número NIP, el Servicio puede tratar datos registrales disponibles en registros públicos, en particular nombre de la empresa, NIP, REGON, KRS, domicilio social, forma jurídica, estado de actividad y códigos PKD. Estos datos se utilizan para facilitar la cumplimentación del perfil, verificar datos registrales, moderar contenidos y garantizar la seguridad y fiabilidad del Servicio.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Finalidades y bases jurídicas",
      paragraphs: ["Los datos personales se tratan con las siguientes finalidades y bases jurídicas:"],
      bullets: [
        "prestación de servicios electrónicos y gestión de cuenta — art. 6.1.b RGPD,",
        "gestión del perfil de empresa, ofertas, sectores, tipos de servicio, panel de usuario, solicitudes RFQ y solicitudes de producción — art. 6.1.b RGPD,",
        "gestión de manifestaciones de interés en solicitudes de producción y habilitación de comunicación B2B entre usuarios — art. 6.1.b y art. 6.1.f RGPD,",
        "gestión de adjuntos RFQ, archivos privados y signed URLs temporales — art. 6.1.b y art. 6.1.f RGPD en materia de seguridad y prevención de abusos,",
        "facturación, contabilidad y obligaciones fiscales si se activan pagos o facturación — art. 6.1.c RGPD,",
        "seguridad informática, registros técnicos, prevención de abusos, moderación y protección del Servicio — art. 6.1.f RGPD,",
        "formulación, ejercicio o defensa de reclamaciones — art. 6.1.f RGPD,",
        "contacto, atención de incidencias, reclamaciones y consultas de socios — art. 6.1.b o art. 6.1.f RGPD según el contexto,",
        "analítica opcional (Google Analytics 4 — medición de tráfico y eventos de conversión para evaluar y mejorar el funcionamiento del portal) y marketing opcional (Meta Pixel — medición de la eficacia de campañas en redes sociales), únicamente cuando estén configurados en el entorno de despliegue y tras el consentimiento expreso previo del usuario — art. 6.1.a RGPD en relación con el art. 399 de la Ley polaca de comunicaciones electrónicas (PKE).",
      ],
      afterBulletsParagraphs: [
        "El Servicio aplica el principio de minimización de datos. El alcance de los datos debe limitarse a la información necesaria para el funcionamiento de la cuenta, perfil de empresa, ofertas, solicitudes de producción, RFQ, contacto, seguridad y trazabilidad en el portal B2B.",
        "WolneMoce opera en un modelo B2B. Los datos de personas jurídicas no siempre constituyen por sí mismos datos personales, pero en la práctica pueden tratarse datos personales de personas físicas, incluidos usuarios de cuentas, personas de contacto, empresarios individuales, propietarios, representantes y empleados.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Solicitudes de producción, interés y visibilidad de datos",
      paragraphs: [
        "En las vistas públicas de solicitudes de producción, WolneMoce muestra solo la información necesaria para valorar el carácter de la solicitud, como título, sector, tipo de servicio, descripción de la necesidad, parámetros del encargo, plazo, ubicación general, presupuesto si consta y estado público.",
        "La vista pública de una solicitud de producción no revela datos de contacto del solicitante, datos administrativos, identificadores técnicos, notas del administrador ni datos privados de la empresa. En particular, pueden permanecer no públicos o protegidos: correo electrónico del usuario, correo para RFQ, teléfono, datos de la persona de contacto, company_id, user_id, capacity_request_id, datos administrativos, notas del admin, motivo de rechazo y datos de contacto del solicitante.",
        "Al pulsar «Estoy interesado» en una solicitud de producción, datos limitados de la empresa interesada —como nombre de la empresa, ubicación general, sector, estado de verificación y fecha de envío— pueden ponerse a disposición del usuario que publicó la solicitud para valorar el interés y establecer un contacto comercial.",
        "El panel puede mostrar el número de manifestaciones de interés como contador, mientras que los detalles de las empresas interesadas están disponibles de forma limitada en una vista dedicada del propietario de la solicitud. Los datos de contacto no se hacen públicos automáticamente. El alcance visible puede depender de la configuración del perfil, el estado de verificación y las funciones disponibles.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Datos operativos, registros y análisis interno de la plataforma",
      paragraphs: [
        "El Servicio puede analizar datos empresariales y operativos básicos generados por la propia aplicación, como el número de registros de empresas, ofertas añadidas, solicitudes RFQ, estados de moderación y eventos básicos de cuenta y seguridad.",
        "Estos datos se utilizan para evaluar el funcionamiento de la plataforma, mejorar la calidad de los servicios, garantizar la seguridad del Servicio y prevenir abusos sobre la base del interés legítimo del responsable (art. 6.1.f RGPD).",
        "Este análisis operativo interno de la aplicación es independiente de las herramientas opcionales de analítica y marketing descritas a continuación y no se basa en cookies opcionales.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Analítica opcional (GA4), marketing (Meta Pixel) y atribución UTM",
      paragraphs: [
        "En WolneMoce (https://www.wolnemoce.com), las herramientas externas opcionales solo pueden activarse cuando se cumplen simultáneamente dos condiciones: que el identificador del proveedor correspondiente esté configurado en el entorno de despliegue y que el usuario haya otorgado un consentimiento expreso y válido para la categoría correspondiente en el panel de configuración de cookies (principio strict opt-in; base jurídica: art. 6.1.a RGPD y art. 399 PKE). Esto aplica a Google Analytics 4 (GA4 — medición de tráfico y eventos de conversión para evaluar y mejorar el portal, únicamente tras consentimiento analítico) y Meta Pixel (Facebook / Instagram — medición de la eficacia de campañas en redes sociales, únicamente tras consentimiento de marketing). En el código de la aplicación, las señales publicitarias de Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) permanecen configuradas como denied; este ajuste concierne exclusivamente a las señales de Google en el código de la aplicación y no prejuzga la configuración de las herramientas de Meta.",
        "La atribución automática de campañas UTM en la capa del navegador y de la aplicación está temporalmente desactivada (Safe Mode): la aplicación no captura nuevos parámetros UTM desde las URL, no guarda nuevas entradas wm_utm en el navegador, elimina selectivamente las entradas históricas accesibles wm_utm del navegador y no muestra ni exporta datos históricos UTM en el panel administrativo. Esta información corresponde a la capa de aplicación y navegador y no implica la eliminación automática de registros previamente almacenados en la base de datos ni el cierre técnico de todas las rutas independientes de escritura en la base de datos.",
        "Con independencia de la atribución automática UTM, el usuario puede indicar voluntariamente durante el registro o una sola vez tras iniciar sesión en el panel de usuario cómo conoció el servicio (encuesta «¿Cómo nos conociste?» / referral_source). Responder no es obligatorio y la encuesta puede omitirse. El registro de la respuesta o de la omisión también sirve para evitar que la encuesta vuelva a mostrarse. Los datos facilitados en formularios, cuentas, ofertas y RFQ se tratan para prestar el servicio B2B, gestionar el contacto, la seguridad y la moderación, y no mediante cookies de marketing.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Destinatarios y proveedores de infraestructura",
      paragraphs: ["Los datos pueden comunicarse a entidades que respaldan la operación del Servicio, incluidos:"],
      bullets: [
        "Supabase — infraestructura de base de datos, autenticación de usuarios, Storage, seguridad y servicios backend,",
        "Vercel — alojamiento e infraestructura de la aplicación,",
        "Stripe — pagos y facturación, si se implementan,",
        "proveedores de correo electrónico y herramientas informáticas,",
        "asesoría contable, despacho jurídico y consultores,",
        "autoridades públicas cuando lo exija la ley,",
        "Google (en relación con Google Analytics 4) y Meta (en relación con Meta Pixel) — como destinatarios potenciales únicamente si la herramienta correspondiente está configurada en el entorno de despliegue y se activa tras el consentimiento válido del usuario.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce utiliza proveedores de infraestructura técnica indispensables para el funcionamiento del portal. Uno de estos proveedores es Supabase, empleado entre otros para la base de datos, autenticación de usuarios, almacenamiento de archivos, mecanismos de seguridad y servicios backend.",
        "En la medida en que Supabase trata datos personales por cuenta de WolneMoce, actúa como encargado del tratamiento conforme a su Data Processing Addendum y a las condiciones de servicio aplicables. Los datos pueden incluir datos de cuenta, contacto, registro, uso y datos introducidos por los usuarios en el portal.",
        "Supabase puede recurrir a subencargados en la medida necesaria para prestar los servicios de infraestructura. En caso de transferencias fuera del Espacio Económico Europeo, se aplican garantías adecuadas, en particular Cláusulas Contractuales Tipo, cuando proceda.",
        "En la función de solicitudes de producción, datos limitados de una empresa interesada pueden ser visibles para el propietario de dicha solicitud conforme a esta Política. Ello no implica la divulgación pública de datos de contacto ni la transferencia automática de los datos completos de la empresa.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "Si se implementan pagos, Stripe puede gestionar los datos necesarios para el pago, facturación, seguridad, prevención del fraude y 3D Secure. El Operador no almacena números completos de tarjeta ni códigos CVC. Según el alcance del servicio, Stripe puede actuar como responsable independiente o encargado del tratamiento y transferir datos fuera del EEE aplicando mecanismos legales adecuados como las Cláusulas Contractuales Tipo.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Transferencias fuera del EEE",
      paragraphs: [
        "Los datos pueden tratarse fuera del Espacio Económico Europeo por proveedores de infraestructura o pagos. En tal caso, se aplican los mecanismos jurídicos adecuados previstos en el RGPD, en particular decisiones de adecuación, Cláusulas Contractuales Tipo u otros instrumentos del RGPD.",
      ],
    },
    {
      id: "retention-periods",
      title: "Plazos de conservación",
      paragraphs: ["Los datos se conservan durante el plazo adecuado a cada finalidad:"],
      bullets: [
        "datos de cuenta — mientras se utilice el Servicio y durante el plazo de prescripción de reclamaciones,",
        "facturas y documentos contables — conforme a la normativa fiscal,",
        "registros de seguridad — durante el tiempo necesario para garantizar la seguridad,",
        "RFQ, solicitudes de producción, manifestaciones de interés y adjuntos — durante el periodo necesario para el servicio, moderación, seguridad y reclamaciones,",
        "El registro de la elección actual de consentimiento de cookies (wm_cookie_consent) se almacena en el navegador durante un máximo de 180 días. En caso de modificación o retirada del consentimiento, dicho registro puede actualizarse. Las cookies opcionales pueden conservarse hasta su caducidad o eliminación. Tras la retirada del consentimiento, la aplicación bloquea nuevos eventos opcionales y elimina las cookies accesibles dentro de sus posibilidades técnicas. El plazo de conservación de datos por parte de los proveedores GA4 o Meta depende de la configuración de sus servicios.",
      ],
    },
    {
      id: "user-rights",
      title: "Derechos de los interesados",
      paragraphs: ["El interesado tiene derecho a:"],
      bullets: [
        "acceder a sus datos,",
        "rectificar sus datos,",
        "suprimir sus datos,",
        "limitar el tratamiento,",
        "portabilidad de los datos,",
        "oponerse al tratamiento,",
        "retirar el consentimiento en cualquier momento —cuando el tratamiento se base en el consentimiento— sin que ello afecte a la licitud del tratamiento basado en el consentimiento previo a su retirada (art. 7.3 RGPD),",
        "presentar una reclamación ante el Presidente de la Oficina de Protección de Datos Personales (PUODO) u otra autoridad de control competente.",
      ],
    },
    {
      id: "voluntariness",
      title: "Carácter voluntario del suministro de datos",
      paragraphs: [
        "Facilitar los datos es voluntario, pero necesario para crear una cuenta, gestionar un perfil de empresa, publicar ofertas o solicitudes de producción, manifestar interés, enviar RFQ, gestionar pagos o contactar con el Operador. No facilitar los datos requeridos puede impedir el uso de determinadas funciones. Otorgar consentimiento para cookies opcionales de analítica o marketing es totalmente voluntario y no condiciona el uso de las funciones básicas del Servicio.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Decisiones automatizadas y elaboración de perfiles",
      paragraphs: [
        "El Operador no aplica decisiones automatizadas, incluida la elaboración de perfiles, que produzcan efectos jurídicos o afecten significativamente de modo similar al interesado en el sentido del art. 22 RGPD. Las herramientas opcionales de analítica o marketing (GA4, Meta Pixel), cuando estén configuradas y aceptadas por el usuario, sirven únicamente a los fines de medición descritos en esta Política y no se emplean para adoptar decisiones automatizadas con efectos jurídicos o de importancia similar.",
      ],
    },
    {
      id: "data-security",
      title: "Seguridad de los datos",
      paragraphs: [
        "El Operador aplica medidas organizativas y técnicas acordes al riesgo, incluidas autenticación, control de acceso, RLS, depósitos privados de Storage y signed URLs con validez temporal para archivos. El usuario debe proteger el acceso a su cuenta y no compartir enlaces a archivos con terceros no autorizados.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Datos en archivos adjuntos de RFQ",
      paragraphs: [
        "El usuario no debe cargar datos excesivos ni documentos que no esté autorizado a compartir. El usuario es responsable de la licitud y autorización para transmitir documentación técnica, planos, especificaciones, fotografías y otros archivos en el marco de los RFQ.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Contacto sobre servicios de socios",
      paragraphs: [
        "Los datos facilitados en el formulario de contacto pueden utilizarse para atender la consulta del usuario. Si la consulta se refiere a un servicio de un socio, los datos pueden transmitirse al socio correspondiente, como Credos o LogiMarket, para preparar una respuesta o definir el alcance de la colaboración.",
        "El alcance de la comunicación debe limitarse a la información necesaria para atender la consulta concreta.",
      ],
    },
    {
      id: "policy-changes",
      title: "Cambios en la política de privacidad",
      paragraphs: [
        "Esta Política de privacidad puede actualizarse en relación con el desarrollo del Servicio, cambios de proveedores, implementación de pagos, cambios normativos o aclaración de los procesos de tratamiento.",
      ],
    },
  ],
};

const privacyFr: TransitionalPrivacyPolicyDocument = {
  locale: "fr",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "Responsable du traitement",
      paragraphs: [
        "Le responsable du traitement des données personnelles traitées au sein du Service est l’Opérateur de WolneMoce : PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Pologne, NIP : 7792017326.",
      ],
    },
    {
      id: "gdpr-contact",
      title: "Contact RGPD",
      paragraphs: [
        "Pour toute question relative à la protection des données personnelles, vous pouvez contacter l’Opérateur par e-mail à kontakt@wolnemoce.com ou par téléphone au +48 604 904 150.",
      ],
    },
    {
      id: "data-subjects",
      title: "Catégories de personnes concernées",
      paragraphs: ["Le traitement concerne les catégories de personnes utilisant le Service ou intervenant dans des échanges B2B :"],
      bullets: [
        "dirigeants et propriétaires d’entreprises,",
        "salariés et représentants d’entreprises,",
        "personnes de contact indiquées dans les demandes RFQ,",
        "utilisateurs publiant des demandes de production,",
        "utilisateurs et entreprises manifestant leur intérêt pour des demandes de production,",
        "administrateurs et opérateurs de comptes d’entreprise,",
        "personnes signalant des abus ou contactant l’Opérateur.",
      ],
    },
    {
      id: "data-categories",
      title: "Catégories de données",
      paragraphs: ["Selon l’utilisation du Service, les données suivantes peuvent être traitées :"],
      bullets: [
        "nom, prénom, e-mail, téléphone et fonction,",
        "raison sociale, NIP, REGON et adresse de l’entreprise,",
        "données du profil d’entreprise, secteurs, services, description et site web,",
        "contenus d’offres, demandes RFQ et coordonnées liées aux RFQ,",
        "contenus des demandes de production, dont titre, secteur, type de service, description du besoin, paramètres de commande, délai, localisation générale, région souhaitée et budget s’il est indiqué,",
        "données relatives aux marques d’intérêt pour une demande de production, dont la date d’envoi et des informations limitées sur l’entreprise intéressée,",
        "pièces jointes RFQ et métadonnées de fichiers,",
        "données techniques, journaux, adresse IP, informations sur l’appareil et le navigateur,",
        "identifiants de compte Supabase, données de session et identifiants techniques tels que user_id, company_id ou capacity_request_id,",
        "données administratives, notes d’administrateur, statuts de modération et motifs de refus lorsque la fonction est disponible,",
        "données de paiement traitées par Stripe si les paiements sont déployés.",
      ],
      afterBulletsParagraphs: [
        "En cas d’utilisation de la récupération des données d’entreprise à partir du numéro NIP, le Service peut traiter des données issues de registres publics, notamment raison sociale, NIP, REGON, KRS, siège social, forme juridique, statut d’activité et codes PKD. Ces données servent à faciliter la création du profil d’entreprise, la vérification des données, la modération ainsi que la sécurité et la fiabilité du Service.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Finalités et bases juridiques",
      paragraphs: ["Les données personnelles sont traitées aux fins et sur les bases juridiques suivantes :"],
      bullets: [
        "fourniture des services électroniques et gestion du compte — art. 6(1)(b) RGPD,",
        "gestion du profil d’entreprise, des offres, secteurs, types de services, du tableau de bord, des RFQ et des demandes de production — art. 6(1)(b) RGPD,",
        "gestion des marques d’intérêt pour les demandes de production et mise en relation B2B entre utilisateurs — art. 6(1)(b) et art. 6(1)(f) RGPD,",
        "gestion des pièces jointes RFQ, fichiers privés et signed URLs temporaires — art. 6(1)(b) et art. 6(1)(f) RGPD pour la sécurité et la prévention des abus,",
        "facturation, comptabilité et obligations fiscales si des paiements sont activés — art. 6(1)(c) RGPD,",
        "sécurité informatique, journaux techniques, prévention des abus, modération et protection du Service — art. 6(1)(f) RGPD,",
        "constatation, exercice ou défense de droits en justice — art. 6(1)(f) RGPD,",
        "contact, traitement des signalements, réclamations et demandes partenaires — art. 6(1)(b) ou art. 6(1)(f) RGPD selon le contexte,",
        "analytique optionnelle (Google Analytics 4 — mesure du trafic et des événements de conversion afin d’évaluer et d’améliorer le fonctionnement du portail) et marketing optionnel (Meta Pixel — mesure de l’efficacité des campagnes sur les réseaux sociaux), uniquement lorsqu’ils sont configurés dans l’environnement de déploiement et après consentement exprès préalable de l’utilisateur — art. 6(1)(a) RGPD en lien avec l’art. 399 de la loi polonaise sur les communications électroniques (PKE).",
      ],
      afterBulletsParagraphs: [
        "Le Service applique le principe de minimisation des données. L’étendue des données doit être limitée aux informations nécessaires au fonctionnement du compte, du profil d’entreprise, des offres, des demandes de production, des RFQ, du contact, de la sécurité et de la traçabilité sur le portail B2B.",
        "WolneMoce fonctionne en modèle B2B. Les données des personnes morales ne constituent pas toujours en soi des données personnelles, mais en pratique des données de personnes physiques (utilisateurs, contacts, entrepreneurs individuels, dirigeants, représentants et salariés) peuvent être traitées.",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "Demandes de production, marques d’intérêt et visibilité",
      paragraphs: [
        "Dans les vues publiques des demandes de production, WolneMoce n’affiche que les informations nécessaires pour évaluer la nature de la demande : titre, secteur, type de service, description du besoin, paramètres de commande, délai, localisation générale, budget le cas échéant et statut public.",
        "La vue publique d’une demande de production ne révèle ni les coordonnées du demandeur, ni les données administratives, ni les identifiants techniques, ni les notes internes, ni les données privées de l’entreprise. Peuvent notamment rester non publics ou protégés : e-mail utilisateur, e-mail RFQ, téléphone, personne de contact, company_id, user_id, capacity_request_id, données administratives, notes d’administrateur, motif de refus et coordonnées du demandeur.",
        "En cas de clic sur « Je suis intéressé » pour une demande de production, des données limitées de l’entreprise intéressée — raison sociale, localisation générale, secteur, statut de vérification et date de manifestation d’intérêt — peuvent être mises à disposition de l’auteur de la demande afin d’évaluer l’intérêt et d’établir un contact commercial.",
        "Le tableau de bord peut afficher le nombre de marques d’intérêt sous forme de compteur, tandis que les détails des entreprises intéressées sont accessibles de manière limitée dans une vue dédiée du propriétaire de la demande. Les coordonnées ne sont pas rendues publiques automatiquement. L’étendue des données visibles peut dépendre des paramètres du profil, du statut de vérification et des fonctions disponibles.",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "Données opérationnelles, journaux et analyse interne",
      paragraphs: [
        "Le Service peut analyser des données commerciales et opérationnelles de base issues de l’application elle-même, telles que le nombre d’inscriptions d’entreprises, d’offres publiées, de demandes RFQ, les statuts de modération et les événements de compte et de sécurité.",
        "Ces données servent à évaluer le fonctionnement de la plateforme, améliorer la qualité des services, assurer la sécurité du Service et prévenir les abus sur la base de l’intérêt légitime du responsable (art. 6(1)(f) RGPD).",
        "Cette analyse opérationnelle interne de l’application est distincte des outils optionnels d’analytique et de marketing décrits ci-dessous et ne repose pas sur des cookies optionnels.",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "Analytique optionnelle (GA4), marketing (Meta Pixel) et attribution UTM",
      paragraphs: [
        "Sur WolneMoce (https://www.wolnemoce.com), les outils externes optionnels ne peuvent être activés que lorsque deux conditions sont cumulativement réunies : la configuration de l’identifiant du fournisseur concerné dans l’environnement de déploiement et le consentement exprès et valide de l’utilisateur pour la catégorie correspondante dans le panneau de gestion des cookies (strict opt-in ; base juridique : art. 6(1)(a) RGPD et art. 399 PKE). Cela concerne Google Analytics 4 (GA4 — mesure du trafic et des événements de conversion pour évaluer et améliorer le portail, uniquement après consentement analytique) ainsi que Meta Pixel (Facebook / Instagram — mesure de l’efficacité des campagnes sur les réseaux sociaux, uniquement après consentement marketing). Dans le code applicatif, les signaux publicitaires Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) restent réglés sur denied ; ce réglage concerne exclusivement les signaux Google côté application et ne préjuge pas de la configuration des outils Meta.",
        "L’attribution automatique des campagnes UTM au niveau du navigateur et de l’application est temporairement désactivée (Safe Mode) : l’application ne capture pas de nouveaux paramètres UTM depuis les URL, n’enregistre pas de nouvelles entrées wm_utm dans le navigateur, supprime sélectivement les entrées historiques wm_utm accessibles dans le navigateur et n’affiche ni n’exporte les données UTM historiques dans le panneau d’administration. Cette information concerne les couches application et navigateur et n’implique pas la suppression automatique des enregistrements antérieurs en base de données ni la fermeture technique de tous les chemins d’écriture indépendants côté base de données.",
        "Indépendamment de l’attribution UTM automatique, l’utilisateur peut indiquer volontairement lors de l’inscription ou une seule fois après sa connexion dans le tableau de bord comment il a connu le service (questionnaire « Comment nous avez-vous connus ? » / referral_source). Répondre n’est pas obligatoire et l’enquête peut être ignorée. L’enregistrement de la réponse ou de son ignorance sert également à éviter un nouvel affichage de l’enquête. Les données saisies dans les formulaires, comptes, offres et RFQ sont traitées pour fournir le service B2B, assurer le contact, la sécurité et la modération, et non via des cookies marketing.",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "Destinataires et fournisseurs d’infrastructure",
      paragraphs: ["Les données peuvent être transmises aux prestataires soutenant le Service, notamment :"],
      bullets: [
        "Supabase — infrastructure de base de données, authentification, Storage, sécurité et services backend,",
        "Vercel — hébergement et infrastructure applicative,",
        "Stripe — paiements et facturation, si activés,",
        "fournisseurs de messagerie et d’outils informatiques,",
        "cabinet comptable, conseil juridique et conseillers,",
        "autorités publiques lorsque la loi l’exige,",
        "Google (au titre de Google Analytics 4) et Meta (au titre de Meta Pixel) — en tant que destinataires potentiels uniquement si l’outil concerné est configuré dans l’environnement de déploiement et activé après consentement valide de l’utilisateur.",
      ],
      afterBulletsParagraphs: [
        "WolneMoce fait appel à des fournisseurs d’infrastructure technique indispensables au fonctionnement du portail. L’un de ces prestataires est Supabase, utilisé notamment pour la base de données, l’authentification, le stockage de fichiers, les mécanismes de sécurité et les services backend.",
        "Dans la mesure où Supabase traite des données personnelles pour le compte de WolneMoce, il agit en qualité de sous-traitant selon son Data Processing Addendum et ses conditions de service applicables. Les données peuvent comprendre notamment les données de compte, de contact, d’inscription, d’utilisation ainsi que les données saisies sur le portail.",
        "Supabase peut faire appel à des sous-traitants ultérieurs dans la mesure nécessaire à la fourniture des services d’infrastructure. En cas de transfert hors de l’Espace économique européen, des garanties appropriées, en particulier des Clauses Contractuelles Types, sont appliquées lorsqu’elles sont requises.",
        "Dans le cadre des demandes de production, des données limitées d’une entreprise intéressée peuvent être visibles par le propriétaire de la demande conformément à la présente Politique. Cela n’implique ni divulgation publique des coordonnées ni transmission automatique de l’ensemble des données de l’entreprise.",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "Si les paiements sont activés, Stripe peut traiter les données nécessaires au paiement, à la facturation, à la sécurité, à la lutte contre la fraude et au 3D Secure. L’Opérateur ne conserve ni les numéros complets de carte ni les codes CVC. Selon le périmètre du service, Stripe peut agir comme responsable de traitement indépendant ou sous-traitant et transférer des données hors EEE moyennant des garanties appropriées telles que les Clauses Contractuelles Types.",
      ],
    },
    {
      id: "eea-transfers",
      title: "Transferts hors de l’EEE",
      paragraphs: [
        "Les données peuvent être traitées hors de l’Espace économique européen par des prestataires d’infrastructure ou de paiement. Dans ce cas, les mécanismes juridiques prévus par le RGPD s’appliquent, notamment les décisions d’adéquation, les Clauses Contractuelles Types ou d’autres instruments du RGPD.",
      ],
    },
    {
      id: "retention-periods",
      title: "Durée de conservation",
      paragraphs: ["Les données sont conservées pendant une durée proportionnée à la finalité :"],
      bullets: [
        "données de compte — pendant l’utilisation du Service et le délai de prescription des réclamations,",
        "factures et pièces comptables — conformément à la réglementation fiscale,",
        "journaux de sécurité — pendant la durée nécessaire à la sécurité,",
        "RFQ, demandes de production, marques d’intérêt et pièces jointes — pendant la durée nécessaire au service, à la modération, à la sécurité et aux réclamations,",
        "L’enregistrement du choix actuel de consentement aux cookies (wm_cookie_consent) est conservé dans le navigateur pendant 180 jours maximum. En cas de modification ou de retrait du consentement, cet enregistrement peut être mis à jour. Les cookies optionnels peuvent être conservés jusqu’à leur expiration ou leur suppression. Après le retrait du consentement, l’application bloque les nouveaux événements optionnels et supprime les cookies accessibles dans la limite de ses capacités techniques. La durée de conservation des données côté fournisseurs GA4 ou Meta dépend de la configuration de leurs services.",
      ],
    },
    {
      id: "user-rights",
      title: "Droits des personnes concernées",
      paragraphs: ["Toute personne concernée dispose des droits suivants :"],
      bullets: [
        "droit d’accès,",
        "droit de rectification,",
        "droit à l’effacement,",
        "droit à la limitation du traitement,",
        "droit à la portabilité,",
        "droit d’opposition,",
        "droit de retirer son consentement à tout moment — lorsque le traitement repose sur le consentement — sans porter atteinte à la licéité du traitement fondé sur le consentement effectué avant ce retrait (art. 7(3) RGPD),",
        "droit d’introduire une réclamation auprès du Président de l’Office de protection des données personnelles (PUODO) ou d’une autre autorité de contrôle compétente.",
      ],
    },
    {
      id: "voluntariness",
      title: "Caractère volontaire de la fourniture des données",
      paragraphs: [
        "La fourniture des données est volontaire, mais nécessaire pour créer un compte, gérer un profil d’entreprise, publier des offres ou demandes de production, manifester un intérêt, envoyer des RFQ, effectuer des paiements ou contacter l’Opérateur. L’absence de données requises peut empêcher l’utilisation de certaines fonctions. Le consentement aux cookies optionnels analytiques ou marketing est entièrement volontaire et ne conditionne pas l’utilisation des fonctions essentielles du Service.",
      ],
    },
    {
      id: "automated-decisions",
      title: "Décisions automatisées et profilage",
      paragraphs: [
        "L’Opérateur ne recourt pas à une prise de décision automatisée, y compris le profilage, produisant des effets juridiques ou affectant de manière significative la personne de façon similaire au sens de l’art. 22 RGPD. Les outils optionnels d’analytique ou de marketing (GA4, Meta Pixel), lorsqu’ils sont configurés dans l’environnement et acceptés par l’utilisateur, servent uniquement aux finalités de mesure décrites dans la présente Politique et ne sont pas utilisés pour des décisions automatisées produisant des effets juridiques ou similaires.",
      ],
    },
    {
      id: "data-security",
      title: "Sécurité des données",
      paragraphs: [
        "L’Opérateur met en œuvre des mesures organisationnelles et techniques adaptées aux risques, notamment authentification, contrôle d’accès, RLS, espaces Storage privés et signed URLs temporaires pour les fichiers. L’utilisateur doit protéger l’accès à son compte et ne pas partager de liens vers des fichiers avec des personnes non autorisées.",
      ],
    },
    {
      id: "rfq-attachments",
      title: "Données dans les pièces jointes RFQ",
      paragraphs: [
        "L’utilisateur ne doit pas transmettre de données excessives ni de documents qu’il n’est pas autorisé à communiquer. Il est responsable de la licéité et de l’autorisation de transmettre des documentations techniques, plans, spécifications, photographies et autres fichiers dans le cadre des RFQ.",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "Contact relatif aux services partenaires",
      paragraphs: [
        "Les données saisies dans le formulaire de contact peuvent être utilisées pour traiter la demande de l’utilisateur. Si celle-ci concerne un service partenaire, les données peuvent être transmises au partenaire concerné, par exemple Credos ou LogiMarket, afin de préparer une réponse ou de définir le périmètre de coopération.",
        "L’étendue de la transmission doit être limitée aux informations nécessaires au traitement de la demande spécifique.",
      ],
    },
    {
      id: "policy-changes",
      title: "Modifications de la politique de confidentialité",
      paragraphs: [
        "La présente Politique de confidentialité peut être mise à jour en fonction de l’évolution du Service, des prestataires, de l’activation des paiements, des évolutions légales ou de la précision des opérations de traitement.",
      ],
    },
  ],
};

const privacyZh: TransitionalPrivacyPolicyDocument = {
  locale: "zh",
  sectionsBeforeProjects: [
    {
      id: "controller",
      title: "数据控制者",
      paragraphs: [
        "本服务中个人数据的数据控制者为 WolneMoce 运营方：PFConsulting Piotr Fiszer，地址：ul. Promienista 114, 60-142 Poznań, 波兰，税号 (NIP)：7792017326。",
      ],
    },
    {
      id: "gdpr-contact",
      title: "个人数据保护联系方式",
      paragraphs: [
        "如涉及个人数据保护事宜，可通过电子邮件 kontakt@wolnemoce.com 或电话 +48 604 904 150 联系运营方。",
      ],
    },
    {
      id: "data-subjects",
      title: "数据主体类别",
      paragraphs: ["数据处理涉及使用本服务或参与 B2B 业务联系的以下类别人员："],
      bullets: [
        "企业所有者，",
        "企业员工及授权代表，",
        "RFQ 询价中指定的联系人，",
        "发布生产需求的用户，",
        "对生产需求表达合作意向的用户和企业，",
        "企业账户管理员及操作员，",
        "举报违规或联系运营方的人员。",
      ],
    },
    {
      id: "data-categories",
      title: "数据类别",
      paragraphs: ["根据使用本服务的方式，可能处理以下数据："],
      bullets: [
        "姓名、电子邮件、电话和职位，",
        "企业名称、NIP、REGON 和企业地址，",
        "企业档案信息、行业、服务范围、简介和网站，",
        "报价内容、RFQ 询价内容及 RFQ 中的联系信息，",
        "生产需求内容，包括标题、行业、服务类型、需求说明、订单参数、期限、大致地点、偏好区域及预算（如提供），",
        "对生产需求表达意向的记录，包括提交日期和意向企业的有限信息，",
        "RFQ 附件及文件元数据，",
        "技术数据、日志、IP 地址、设备和浏览器信息，",
        "Supabase 账户标识符、会话数据及技术标识符（如 user_id、company_id、capacity_request_id），",
        "管理数据、管理员备注、审核状态及拒绝原因（如该功能可用），",
        "如启用支付功能，由 Stripe 处理的支付相关数据。",
      ],
      afterBulletsParagraphs: [
        "使用按 NIP 查询企业信息功能时，本服务可能处理公共登记册中公开的企业登记信息，特别是企业名称、NIP、REGON、KRS、注册地址、法律形式、经营状态及 PKD 编码。此类数据用于协助完善企业档案、核验登记信息、内容审核以及保障本服务的安全性与可靠性。",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "处理目的与法律依据",
      paragraphs: ["个人数据基于以下目的和法律依据进行处理："],
      bullets: [
        "提供电子服务与账户管理 — GDPR 第 6 条第 1 款 b 项，",
        "运营企业档案、报价、行业、服务类型、用户面板、RFQ 与生产需求 — GDPR 第 6 条第 1 款 b 项，",
        "处理生产需求合作意向并促成用户之间的 B2B 沟通 — GDPR 第 6 条第 1 款 b 项及 f 项，",
        "处理 RFQ 附件、私有文件及限时 signed URLs — GDPR 第 6 条第 1 款 b 项及 f 项（用于安全保障和防滥用），",
        "如启用支付或计费，用于开票、会计和税务合规 — GDPR 第 6 条第 1 款 c 项，",
        "IT 安全、技术日志、防滥用、内容审核及平台保护 — GDPR 第 6 条第 1 款 f 项，",
        "确立、行使或抗辩法律主张 — GDPR 第 6 条第 1 款 f 项，",
        "联系沟通、举报处理、投诉及合作伙伴咨询 — 视具体情形适用 GDPR 第 6 条第 1 款 b 项或 f 项，",
        "可选统计分析（Google Analytics 4 — 测量流量与转化事件，以评估和改进平台运行）及可选营销（Meta Pixel — 测量社交媒体推广活动效果），仅在部署环境中完成配置并获得用户事先明确同意后启用 — GDPR 第 6 条第 1 款 a 项及波兰《电子通信法》（PKE）第 399 条。",
      ],
      afterBulletsParagraphs: [
        "本服务遵循数据最小化原则。数据范围应限于账户运行、企业档案、报价、生产需求、RFQ、联系沟通、安全保障及 B2B 平台可追溯性所必需的信息。",
        "WolneMoce 采用 B2B 模式。法人企业数据本身并非总是个人数据，但在实际使用本服务过程中，仍可能处理自然人的个人数据，包括账户用户、联系人、个体经营者、企业所有者、代表及员工。",
      ],
    },
    {
      id: "production-requests-visibility",
      title: "生产需求、合作意向与数据可见性",
      paragraphs: [
        "在生产需求的公开视图中，WolneMoce 仅展示评估需求性质所需的信息，例如标题、行业、服务类型、需求说明、订单参数、期限、大致地点、预算（如提供）以及需求的公开状态。",
        "生产需求的公开视图不会披露发布方的联系方式、管理数据、技术标识符、管理员备注或企业私有数据。非公开或受保护的信息尤其包括：用户邮箱、RFQ 专用邮箱、电话、联系人信息、company_id、user_id、capacity_request_id、管理数据、管理员备注、内容拒绝原因以及发布方未在公开视图中展示的联系方式。",
        "在生产需求页面点击“我有兴趣”后，表达意向企业的有限信息（如企业名称、大致地点、行业、认证状态及提交日期）可能会向该需求的发布者展示，以便评估合作意向及后续商业联系。",
        "后台面板可将意向数量显示为计数器，而意向企业的详细信息仅在需求发布者的专用视图中以有限范围提供。联系方式不会自动向公众公开，具体可见范围取决于档案设置、认证状态及当时可用功能。",
      ],
    },
    {
      id: "operational-data-and-logs",
      title: "运营数据、日志与平台内部运行分析",
      paragraphs: [
        "本服务可分析源自应用本身的基础业务与运营数据，例如企业注册数量、新增报价数量、RFQ 询价数量、审核状态以及账户与安全基础事件。",
        "上述数据用于评估平台运行状况、提升服务质量、保障本服务安全及防止滥用，法律依据为控制者的正当利益（GDPR 第 6 条第 1 款 f 项）。",
        "此类应用内部运营分析独立于下文所述的可选分析与营销工具，且不依赖可选 Cookie。",
      ],
    },
    {
      id: "marketing-analytics-and-attribution",
      title: "可选分析（GA4）、营销（Meta Pixel）与 UTM 归因",
      paragraphs: [
        "在 WolneMoce（https://www.wolnemoce.com），可选外部工具仅在同时满足两项条件时才会被启用：部署环境中配置了对应提供方标识符，且用户在 Cookie 设置面板中针对相应类别给予有效明确同意（严格事前同意 / strict opt-in；法律依据：GDPR 第 6 条第 1 款 a 项及 PKE 第 399 条）。这适用于 Google Analytics 4（GA4 — 测量流量与转化事件以评估和改进平台运行，仅在分析同意后启用）以及 Meta Pixel（Facebook / Instagram — 测量社交媒体推广活动效果，仅在营销同意后启用）。在应用代码中，Google Consent Mode v2 广告信号（ad_storage、ad_user_data、ad_personalization）保持为 denied；该设置仅针对应用端的 Google 信号，并不决定 Meta 工具的配置状态。",
        "浏览器与应用层的自动 UTM 活动归因目前暂时停用（Safe Mode）：应用不会从 URL 捕获新的 UTM 参数，不会在浏览器中写入新的 wm_utm 记录，会选择性清除浏览器中可访问的历史 wm_utm 记录，且不在管理后台展示或导出历史 UTM 数据。本说明仅针对应用层与浏览器层的行为，不代表自动删除数据库中既往已存储的记录，亦不代表数据库层所有独立写入路径均已完成技术关闭。",
        "与自动 UTM 归因相独立，用户可在注册时或在登录后于用户面板中一次性自愿填写获知本平台的渠道（“您是如何得知我们的？” / referral_source）。填写回答并非强制要求，也可跳过该问卷；保存回答或跳过记录亦用于避免再次显示该问卷。用户在表单、账户、报价及 RFQ 中提供的数据仅用于提供 B2B 服务、沟通、安全及审核，而非通过营销 Cookie 收集。",
      ],
    },
    {
      id: "recipients-and-infrastructure",
      title: "数据接收方与基础设施提供方",
      paragraphs: ["数据可能向支持本服务运行的相关方提供，包括："],
      bullets: [
        "Supabase — 数据库、用户身份验证、Storage 文件存储、安全与后端基础设施，",
        "Vercel — 应用托管与交付基础设施，",
        "Stripe — 如启用支付功能时的支付与结算服务，",
        "电子邮件与 IT 服务提供方，",
        "会计机构、律师事务所及顾问，",
        "法律要求时向主管公共机关提供，",
        "Google（与 Google Analytics 4 相关）及 Meta（与 Meta Pixel 相关）— 仅在部署环境中配置相应工具并在用户授予有效同意后启用时作为潜在数据接收方。",
      ],
      afterBulletsParagraphs: [
        "WolneMoce 使用平台运行所必需的技术基础设施提供方。其中之一为 Supabase，用于数据库运行、用户身份验证、文件存储、安全机制及后端服务。",
        "在 Supabase 代表 WolneMoce 处理个人数据的范围内，其依据数据处理附录（Data Processing Addendum）及适用服务条款作为数据处理者行事。数据尤其可能涵盖账户数据、联系信息、注册数据、使用数据及用户输入平台的数据。",
        "Supabase 可在提供基础设施服务所需的范围内委托次级处理者。如涉及向欧洲经济区（EEA）以外传输数据，将在适用情形下采用适当的数据保护机制，特别是标准合同条款（SCC）。",
        "在生产需求功能中，表达意向企业的有限信息可按本政策规则向对应需求发布者展示，但这不意味着公开披露联系方式或自动提供企业全部数据。",
      ],
    },
    {
      id: "stripe-payments",
      title: "Stripe",
      paragraphs: [
        "如启用支付功能，Stripe 可能处理支付、开票、安全、防欺诈及 3D Secure 所需的数据。运营方不保存完整银行卡号或 CVC 安全码。视服务范围而定，Stripe 可能作为独立控制者或处理者行事，并在采用标准合同条款等适当法律保障机制的前提下向欧洲经济区以外传输数据。",
      ],
    },
    {
      id: "eea-transfers",
      title: "向欧洲经济区以外的数据传输",
      paragraphs: [
        "基础设施或支付提供方可能在欧洲经济区以外处理数据。在此情形下，将适用 GDPR 规定的适当法律保障机制，特别是充分性认定、标准合同条款或 GDPR 规定的其他工具。",
      ],
    },
    {
      id: "retention-periods",
      title: "数据保存期限",
      paragraphs: ["数据按与处理目的相适应的期限保存："],
      bullets: [
        "账户数据 — 在使用本服务期间及法定诉讼时效期内，",
        "发票及会计凭证 — 依照税务法规要求，",
        "安全日志 — 在保障平台安全所必需的期限内，",
        "RFQ、生产需求、合作意向及附件 — 在提供服务、审核、安全保障及主张权利所必需的期限内，",
        "当前 Cookie 同意选择记录（wm_cookie_consent）在浏览器中最多保存 180 天。如更改或撤回同意，该记录可能会被更新。可选 Cookie 可能会保存至其到期或被删除为止。撤回同意后，应用会阻止后续可选事件，并在自身技术能力范围内删除可访问的 Cookie。GA4 或 Meta 服务提供方侧的数据保存期限取决于其相关服务的配置。",
      ],
    },
    {
      id: "user-rights",
      title: "数据主体权利",
      paragraphs: ["数据主体依法享有以下权利："],
      bullets: [
        "访问个人数据，",
        "更正不准确数据，",
        "删除个人数据，",
        "限制处理，",
        "数据可携权，",
        "对处理提出异议，",
        "随时撤回同意 — 针对基于同意进行的处理 — 且不影响撤回前基于同意已开展处理的合法性（GDPR 第 7 条第 3 款），",
        "向波兰个人数据保护局局长（PUODO）或其他主管监管机构提出申诉。",
      ],
    },
    {
      id: "voluntariness",
      title: "提供数据的自愿性",
      paragraphs: [
        "提供数据属于自愿行为，但为创建账户、维护企业档案、发布报价或生产需求、提交意向、发送 RFQ、办理支付或联系运营方所必需。未提供必要数据可能导致无法使用部分服务功能。对可选分析或营销 Cookie 授予同意完全自愿，并非使用本服务核心功能的条件。",
      ],
    },
    {
      id: "automated-decisions",
      title: "自动化决策与用户画像",
      paragraphs: [
        "运营方不采用 GDPR 第 22 条意义上会对数据主体产生法律效力或类似重大影响的自动化决策（包括用户画像）。可选分析或营销工具（GA4、Meta Pixel）在部署环境中配置并获用户同意时，仅用于本政策所述的测量目的，不用于作出具有法律效力或类似重大影响的自动化决策。",
      ],
    },
    {
      id: "data-security",
      title: "数据安全",
      paragraphs: [
        "运营方采取与风险相称的组织与技术安全措施，包括身份验证、访问控制、行级安全（RLS）、私有 Storage 存储桶以及文件限时 signed URLs。用户应妥善保护账户访问权限，避免将私有文件链接分享给未经授权的第三方。",
      ],
    },
    {
      id: "rfq-attachments",
      title: "RFQ 附件中的数据",
      paragraphs: [
        "用户不应上传多余数据或无权分享的文件。用户应对在 RFQ 中提交的技术资料、图纸、规格说明、照片及其他文件的合法性与授权承担责任。",
      ],
    },
  ],
  sectionsAfterProjects: [
    {
      id: "partner-services-contact",
      title: "合作伙伴服务咨询",
      paragraphs: [
        "联系表单中提交的数据可用于处理用户咨询。如咨询涉及合作伙伴服务，相关信息可转交对应合作伙伴（例如 Credos 或 LogiMarket），以便回复咨询或商定合作范围。",
        "数据传递范围应限于处理该项具体咨询所必需的信息。",
      ],
    },
    {
      id: "policy-changes",
      title: "隐私政策变更",
      paragraphs: [
        "本隐私政策可能因本服务发展、服务提供方变更、支付功能上线、法律法规变化或数据处理流程细化而更新。",
      ],
    },
  ],
};

export const TRANSITIONAL_PRIVACY_POLICIES: Record<
  LegalLocale,
  TransitionalPrivacyPolicyDocument
> = {
  pl: privacyPl,
  en: privacyEn,
  de: privacyDe,
  uk: privacyUk,
  es: privacyEs,
  fr: privacyFr,
  zh: privacyZh,
};

const cookiesPl: TransitionalCookiePolicyDocument = {
  locale: "pl",
  sections: [
    {
      id: "operator-details",
      title: "Dane Operatora",
      paragraphs: [
        "Operatorem i administratorem Serwisu jest: PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polska, NIP: 7792017326. Kontakt w sprawach cookies i ochrony prywatności: kontakt@wolnemoce.com, tel: +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "Czym są cookies i podobne technologie",
      paragraphs: [
        "Cookies to niewielkie pliki tekstowe zapisywane na urządzeniu użytkownika przez przeglądarkę. Podobne funkcje mogą pełnić także inne technologie lokalnego przechowywania danych, w tym mechanizmy sesji logowania, preferencji języka lub tymczasowe zapamiętanie danych formularza po stronie przeglądarki.",
        "Zasady przechowywania informacji lub uzyskiwania dostępu do informacji na urządzeniu końcowym użytkownika wynikają w szczególności z Prawa komunikacji elektronicznej, w tym art. 399 PKE, oraz z zasad ePrivacy.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Opcjonalna analityka (GA4), marketing (Meta Pixel) i Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) stosuje baner zgody na pliki cookies w modelu strict opt-in oraz mechanizm Google Consent Mode v2 (tryb Basic). Wszystkie kategorie opcjonalne (analityczne i marketingowe) są domyślnie odznaczone i wyłączone, a zewnętrzne skrypty analityczne lub marketingowe nie są ładowane przed udzieleniem ważnej zgody użytkownika.",
        "W kodzie aplikacji sygnały reklamowe Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) pozostają ustawione na wartość denied; ustawienie to dotyczy wyłącznie sygnałów Google w aplikacji i nie przesądza o konfiguracji narzędzi Meta. Zapisany wybór zgody w kluczu wm_cookie_consent (cookie oraz kopia synchronizacyjna w localStorage) obowiązuje przez maksymalnie 180 dni.",
        "Opcjonalne narzędzia mogą zostać uruchomione wyłącznie po łącznym spełnieniu dwóch warunków — skonfigurowaniu odpowiedniego identyfikatora dostawcy w środowisku wdrożeniowym oraz wyrażeniu przez użytkownika ważnej zgody (art. 6 ust. 1 lit. a RODO i art. 399 PKE):",
      ],
      bullets: [
        "Google Analytics 4 (GA4) — pomiar ruchu i zdarzeń konwersyjnych w celu oceny i poprawy działania portalu (wyłącznie po zgodzie na cookies analityczne oraz przy skonfigurowanym identyfikatorze GA4).",
        "Meta Pixel (Facebook / Instagram) — pomiar skuteczności kampanii w mediach społecznościowych (wyłącznie po zgodzie na cookies marketingowe oraz przy skonfigurowanym identyfikatorze Meta Pixel).",
      ],
      afterBulletsParagraphs: [
        "Przy braku konfiguracji dostawcy w środowisku lub przy braku zgody użytkownika powyższe skrypty nie są ładowane.",
      ],
    },
    {
      id: "technology-categories",
      title: "Jakich kategorii technologii używa portal",
      paragraphs: ["Portal wykorzystuje następujące kategorie technologii przeglądarkowych:"],
      bullets: [
        "Niezbędne i techniczne — wymagane do działania Serwisu oraz zapamiętania wyboru zgody (wm_cookie_consent, ważność 180 dni, synchronizacja pomiędzy kartami).",
        "Bezpieczeństwa — pomagają chronić konto, sesję i panel użytkownika.",
        "Sesyjne i logowania — utrzymują sesję zalogowanego użytkownika (Supabase Auth).",
        "Preferencje języka — obejmują cookie wm_locale, które zapamiętuje wybrany język interfejsu.",
        "Formularze i panel — obejmują technologie potrzebne do obsługi formularzy po stronie przeglądarki, np. tymczasowych szkiców zapytań RFQ.",
        "Automatyczna atrybucja kampanii UTM (wm_utm) — czasowo wyłączona w warstwie aplikacji i przeglądarki (Safe Mode): aplikacja nie przechwytuje nowych parametrów UTM z URL, nie tworzy nowych wpisów wm_utm i selektywnie usuwa dostępne historyczne wpisy wm_utm z cookie oraz localStorage. Rozwiązanie to jest niezależne od dobrowolnej ankiety „Skąd o nas wiesz?” (referral_source), dostępnej podczas rejestracji lub jednorazowo po zalogowaniu w panelu z możliwością pominięcia (zapis odpowiedzi lub pominięcia zapobiega ponownemu wyświetlaniu ankiety), i nie oznacza automatycznego usunięcia historycznych danych UTM z bazy danych ani zamknięcia wszystkich ścieżek zapisu po stronie bazy.",
        "Analityczne i marketingowe (opcjonalne) — wyłącznie po spełnieniu obu warunków: aktywnej konfiguracji danego dostawcy w środowisku oraz ważnej zgody użytkownika w banerze cookies (GA4 dla zgody analitycznej, Meta Pixel dla zgody marketingowej).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth i sesja logowania",
      paragraphs: [
        "Serwis wykorzystuje mechanizmy sesyjne Supabase Auth do utrzymania logowania użytkownika, zabezpieczenia dostępu do panelu oraz autoryzacji działań w aplikacji. Bez tych mechanizmów logowanie i ochrona konta nie działałyby prawidłowo.",
        "Aplikacja korzysta z @supabase/ssr i adaptera cookies dla sesji po stronie serwera i middleware. Dokument nie wskazuje konkretnych nazw tokenów Supabase, ponieważ nie są one jawnie zdefiniowane w kodzie aplikacji. Technologie Supabase Auth służą do utrzymania bezpiecznej sesji zalogowanego użytkownika, w tym tokenu dostępu i tokenu odświeżania przechowywanych zgodnie z konfiguracją aplikacji.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Dostawcy infrastruktury",
      paragraphs: [
        "Dostawcy infrastruktury, tacy jak Vercel i Supabase, mogą wykorzystywać techniczne cookies, logi lub podobne identyfikatory konieczne do działania aplikacji, bezpieczeństwa, routingu, obsługi sesji i stabilności usług.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Dane formularzy, kont, ofert i RFQ",
      paragraphs: [
        "Dane podawane w formularzach, kontach użytkowników, profilach firm, ofertach i RFQ (w tym dobrowolnie wskazane źródło informacji o serwisie referral_source) nie są zbierane przez cookies marketingowe. Są przetwarzane jako dane potrzebne do świadczenia usługi, obsługi konta, publikacji treści, komunikacji B2B, bezpieczeństwa, moderacji i obsługi zapytań.",
      ],
    },
    {
      id: "consent-management",
      title: "Zgoda, wycofanie zgody i zarządzanie cookies",
      paragraphs: [
        "Cookies niezbędne są wymagane do działania portalu i mogą być stosowane bez odrębnej zgody w zakresie dopuszczalnym przez prawo. Opcjonalne narzędzia analityczne (GA4) lub marketingowe (Meta Pixel) — jeżeli są skonfigurowane w środowisku — są uruchamiane wyłącznie po wyraźnej zgodzie użytkownika w banerze cookies (art. 6 ust. 1 lit. a RODO i art. 399 PKE).",
        "Użytkownik ma prawo w dowolnym momencie zmienić lub wycofać swoją zgodę bez wpływu na zgodność z prawem przetwarzania dokonanego na podstawie zgody przed jej wycofaniem (art. 7 ust. 3 RODO), korzystając z przycisku ustawień cookies dostępnego poniżej oraz w stopce strony, a także zarządzając plikami cookies w ustawieniach przeglądarki. Po wycofaniu zgody aplikacja blokuje dalsze opcjonalne zdarzenia w bieżącej sesji i selektywnie usuwa dostępne po stronie przeglądarki cookies opcjonalne (pliki zewnętrznych dostawców lub oznaczone jako HttpOnly mogą wymagać usunięcia w ustawieniach przeglądarki).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Skutki wyłączenia cookies",
      paragraphs: [
        "Wyłączenie cookies niezbędnych może spowodować, że logowanie, panel użytkownika, ochrona sesji, autoryzacja, formularze lub podstawowe funkcje Serwisu nie będą działały prawidłowo.",
      ],
    },
    {
      id: "policy-changes",
      title: "Zmiany polityki cookies",
      paragraphs: [
        "Polityka Cookies może być aktualizowana w związku z rozwojem Serwisu, zmianami dostawców, wdrożeniem narzędzi wymagających zgody użytkownika albo zmianami prawa.",
        "Signed URLs używane do czasowego dostępu do prywatnych plików nie są cookies i nie są opisywane jako cookies w tej polityce.",
      ],
    },
  ],
};

const cookiesEn: TransitionalCookiePolicyDocument = {
  locale: "en",
  sections: [
    {
      id: "operator-details",
      title: "Operator Details",
      paragraphs: [
        "The Operator and controller of the Service is PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Poland, Tax ID (NIP): 7792017326. Contact regarding cookies and privacy: kontakt@wolnemoce.com, phone: +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "What Cookies and Similar Technologies Are",
      paragraphs: [
        "Cookies are small text files stored on a user's device by the browser. Similar functions may also be performed by other local browser storage technologies, including login session mechanisms, language preferences, or temporary browser-side form drafts.",
        "Rules governing storing or accessing information on a user's terminal equipment derive in particular from the Polish Electronic Communications Law (including Art. 399 PKE) and ePrivacy principles.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Optional Analytics (GA4), Marketing (Meta Pixel), and Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) uses a strict opt-in cookie consent banner and Google Consent Mode v2 (Basic mode). All optional categories (analytics and marketing) are unchecked and disabled by default, and external analytics or marketing scripts are not loaded prior to valid user consent.",
        "In application code, Google Consent Mode v2 advertising signals (ad_storage, ad_user_data, ad_personalization) remain set to denied; this setting applies exclusively to Google signals in application code and does not determine the configuration of Meta tools. A saved consent choice stored under wm_cookie_consent (cookie plus localStorage copy for cross-tab synchronization) remains valid for up to 180 days.",
        "Optional tools may be loaded only when both conditions are met simultaneously — the respective provider identifier is configured in the deployment environment and the user has granted valid explicit consent (Art. 6(1)(a) GDPR and Art. 399 PKE):",
      ],
      bullets: [
        "Google Analytics 4 (GA4) — measuring traffic and conversion events in order to evaluate and improve portal operation (solely after analytics consent and when a GA4 identifier is configured).",
        "Meta Pixel (Facebook / Instagram) — measuring the effectiveness of social media campaigns (solely after marketing consent and when a Meta Pixel identifier is configured).",
      ],
      afterBulletsParagraphs: [
        "Where a provider is not configured in the environment or user consent has not been granted, these scripts are not loaded.",
      ],
    },
    {
      id: "technology-categories",
      title: "Categories of Technologies Used by the Platform",
      paragraphs: ["The platform uses the following categories of browser technologies:"],
      bullets: [
        "Necessary and technical — required to operate the Service and remember consent preferences (wm_cookie_consent, 180-day validity, cross-tab synchronization).",
        "Security — help protect user accounts, sessions, and the dashboard.",
        "Session and authentication — maintain the logged-in user session (Supabase Auth).",
        "Language preferences — include the wm_locale cookie storing the selected interface language.",
        "Forms and dashboard — support client-side form handling, such as temporary RFQ drafts.",
        "Automatic UTM campaign attribution (wm_utm) — temporarily disabled in the browser and application layers (Safe Mode): the application does not capture new UTM parameters from URLs, does not create new wm_utm entries, and selectively removes accessible legacy wm_utm entries from cookies and localStorage. This is independent of the voluntary 'How did you hear about us?' (referral_source) survey available during registration or once after signing in to the dashboard (with a dismiss option; recording the response or dismissal prevents it from being shown again), and does not mean automatic deletion of historical UTM data stored in the database or closure of all database-layer write paths.",
        "Analytics and marketing (optional) — loaded only when both conditions are met: active provider configuration in the environment and valid user consent in the cookie banner (GA4 for analytics consent, Meta Pixel for marketing consent).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth and Login Session",
      paragraphs: [
        "The Service uses Supabase Auth session mechanisms to maintain user login, secure dashboard access, and authorize actions within the application. Without these mechanisms, login and account protection would not function properly.",
        "The application uses @supabase/ssr and a cookie adapter for server-side and middleware sessions. This document does not list specific Supabase token names because they are not explicitly defined in application code. Supabase Auth technologies maintain a secure authenticated session, including access and refresh tokens stored in accordance with application configuration.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Infrastructure Providers",
      paragraphs: [
        "Infrastructure providers such as Vercel and Supabase may use technical cookies, logs, or similar identifiers necessary for application operation, security, routing, session handling, and service stability.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Form, Account, Offer, and RFQ Data",
      paragraphs: [
        "Data entered in forms, user accounts, company profiles, offers, and RFQs (including the voluntary referral_source survey) is not collected through marketing cookies. It is processed as data needed for service delivery, account management, content publication, B2B communication, security, moderation, and inquiry handling.",
      ],
    },
    {
      id: "consent-management",
      title: "Consent, Withdrawal, and Managing Cookies",
      paragraphs: [
        "Necessary cookies are required for the platform to function and may be used without separate consent to the extent permitted by law. Optional analytics (GA4) or marketing (Meta Pixel) tools — where configured in the environment — are activated only after explicit user consent in the cookie banner (Art. 6(1)(a) GDPR and Art. 399 PKE).",
        "You have the right to change or withdraw your consent at any time without affecting the lawfulness of processing based on consent before its withdrawal (Art. 7(3) GDPR), using the Cookie Settings button below or in the page footer, as well as managing cookies in your browser settings. Upon withdrawal, the application blocks further optional events in the current session and selectively removes client-accessible optional cookies (third-party or HttpOnly cookies may require removal via browser settings).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Effects of Disabling Cookies",
      paragraphs: [
        "Disabling necessary cookies may prevent login, the user dashboard, session protection, authorization, forms, or core Service features from working properly.",
      ],
    },
    {
      id: "policy-changes",
      title: "Changes to the Cookie Policy",
      paragraphs: [
        "This Cookie Policy may be updated in connection with Service development, provider changes, deployment of tools requiring user consent, or legal changes.",
        "Signed URLs used for time-limited access to private files are not cookies and are not described as cookies in this policy.",
      ],
    },
  ],
};

const cookiesDe: TransitionalCookiePolicyDocument = {
  locale: "de",
  sections: [
    {
      id: "operator-details",
      title: "Angaben zum Betreiber",
      paragraphs: [
        "Betreiber und Verantwortlicher des Dienstes ist PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polen, NIP: 7792017326. Kontakt für Cookies und Datenschutz: kontakt@wolnemoce.com, Tel.: +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "Was Cookies und ähnliche Technologien sind",
      paragraphs: [
        "Cookies sind kleine Textdateien, die vom Browser auf dem Endgerät gespeichert werden. Ähnliche Funktionen können auch andere lokale Speichertechnologien erfüllen, darunter Anmeldesitzungen, Spracheinstellungen oder temporäre Formularentwürfe.",
        "Die Regeln für das Speichern oder Auslesen von Informationen auf dem Endgerät ergeben sich insbesondere aus dem polnischen Gesetz über elektronische Kommunikation (u. a. Art. 399 PKE) sowie den ePrivacy-Grundsätzen.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Optionale Analyse (GA4), Marketing (Meta Pixel) und Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) verwendet ein Cookie-Einwilligungsbanner nach dem Strict-Opt-in-Prinzip sowie Google Consent Mode v2 (Basic-Modus). Alle optionalen Kategorien (Analyse und Marketing) sind standardmäßig abgewählt und deaktiviert; externe Analyse- oder Marketingskripte werden nicht vor einer wirksamen Einwilligung geladen.",
        "Im Anwendungscode bleiben Google-Consent-Mode-v2-Werbesignale (ad_storage, ad_user_data, ad_personalization) auf denied gesetzt; diese Einstellung gilt ausschließlich für Google-Signale in der Anwendung und trifft keine Aussage über die Konfiguration von Meta-Tools. Eine gespeicherte Einwilligung unter wm_cookie_consent (Cookie sowie localStorage-Kopie zur Tab-Synchronisation) gilt maximal 180 Tage.",
        "Optionale Tools können nur bei gleichzeitiger Erfüllung zweier Voraussetzungen geladen werden – Konfiguration der jeweiligen Anbieter-ID in der Bereitstellungsumgebung sowie wirksame ausdrückliche Einwilligung (Art. 6 Abs. 1 lit. a DSGVO und Art. 399 PKE):",
      ],
      bullets: [
        "Google Analytics 4 (GA4) – Messung von Traffic und Konversionsereignissen zur Bewertung und Verbesserung des Portals (nur nach Analyse-Einwilligung und bei konfigurierter GA4-ID).",
        "Meta Pixel (Facebook / Instagram) – Messung der Wirksamkeit von Social-Media-Kampagnen (nur nach Marketing-Einwilligung und bei konfigurierter Meta-Pixel-ID).",
      ],
      afterBulletsParagraphs: [
        "Ohne Anbieterkonfiguration in der Umgebung oder ohne Einwilligung des Nutzers werden diese Skripte nicht geladen.",
      ],
    },
    {
      id: "technology-categories",
      title: "Kategorien der im Portal verwendeten Technologien",
      paragraphs: ["Das Portal nutzt folgende Kategorien von Browser-Technologien:"],
      bullets: [
        "Notwendige und technische Technologien – erforderlich für den Betrieb des Dienstes und das Speichern der Einwilligungsentscheidung (wm_cookie_consent, 180 Tage Gültigkeit, Tab-Synchronisation).",
        "Sicherheit – dienen dem Schutz von Konto, Sitzung und Nutzerbereich.",
        "Sitzung und Anmeldung – halten die Anmeldesitzung aufrecht (Supabase Auth).",
        "Spracheinstellungen – umfassen das Cookie wm_locale für die gewählte Sprache.",
        "Formulare und Bereich – unterstützen clientseitige Formularfunktionen, z. B. temporäre RFQ-Entwürfe.",
        "Automatische UTM-Kampagnenattribution (wm_utm) – in der Browser- und Anwendungsschicht vorübergehend deaktiviert (Safe Mode): Die Anwendung erfasst keine neuen UTM-Parameter aus URLs, legt keine neuen wm_utm-Einträge an und entfernt zugängliche historische wm_utm-Einträge selektiv aus Cookie und localStorage. Dies ist unabhängig von der freiwilligen Umfrage (referral_source) bei der Registrierung oder einmalig nach der Anmeldung im Benutzerbereich mit Möglichkeit zum Überspringen (die Speicherung der Antwort oder des Überspringens verhindert ein erneutes Anzeigen) und bedeutet keine automatische Löschung historischer UTM-Daten in der Datenbank und keine Schließung aller Datenbank-Schreibpfade.",
        "Analyse und Marketing (optional) – nur bei gleichzeitiger Erfüllung beider Bedingungen: aktive Anbieterkonfiguration in der Umgebung und wirksame Nutzereinwilligung im Cookie-Banner (GA4 bei Analyse-Einwilligung, Meta Pixel bei Marketing-Einwilligung).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth und Anmeldesitzung",
      paragraphs: [
        "Der Dienst verwendet Sitzungsmechanismen von Supabase Auth zur Aufrechterhaltung der Anmeldung, Absicherung des Nutzerbereichs und Autorisierung von Aktionen. Ohne diese Mechanismen würden Anmeldung und Kontoschutz nicht ordnungsgemäß funktionieren.",
        "Die Anwendung nutzt @supabase/ssr und einen Cookie-Adapter für Server- und Middleware-Sitzungen. Dieses Dokument nennt keine konkreten Supabase-Tokennamen, da diese nicht fest im Anwendungscode definiert sind. Supabase Auth dient der sicheren Sitzungsverwaltung einschließlich Zugriffs- und Aktualisierungstoken gemäß der Anwendungskonfiguration.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Infrastrukturanbieter",
      paragraphs: [
        "Infrastrukturanbieter wie Vercel und Supabase können technische Cookies, Protokolle oder ähnliche Kennungen verwenden, die für Betrieb, Sicherheit, Routing, Sitzungsverwaltung und Stabilität erforderlich sind.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Formular-, Konto-, Angebots- und RFQ-Daten",
      paragraphs: [
        "Angaben in Formularen, Nutzerkonten, Unternehmensprofilen, Angeboten und RFQs (einschließlich des freiwilligen Feldes referral_source) werden nicht über Marketing-Cookies erhoben, sondern zur Leistungserbringung, Kontoverwaltung, Inhaltsveröffentlichung, B2B-Kommunikation, Sicherheit, Moderation und Anfragebearbeitung verarbeitet.",
      ],
    },
    {
      id: "consent-management",
      title: "Einwilligung, Widerruf und Verwaltung von Cookies",
      paragraphs: [
        "Notwendige Cookies sind für den Betrieb erforderlich und können im gesetzlich zulässigen Rahmen ohne gesonderte Einwilligung eingesetzt werden. Optionale Analyse- (GA4) oder Marketingtools (Meta Pixel) werden – sofern in der Umgebung konfiguriert – erst nach ausdrücklicher Einwilligung im Cookie-Banner aktiviert (Art. 6 Abs. 1 lit. a DSGVO und Art. 399 PKE).",
        "Sie haben das Recht, Ihre Einwilligung jederzeit ohne Auswirkung auf die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung zu ändern oder zu widerrufen (Art. 7 Abs. 3 DSGVO), über die Schaltfläche für Cookie-Einstellungen unten oder in der Fußzeile sowie in den Browsereinstellungen. Nach einem Widerruf blockiert die Anwendung weitere optionale Ereignisse in der laufenden Sitzung und entfernt selektiv zugängliche optionale Cookies (Drittanbieter- oder HttpOnly-Cookies müssen ggf. im Browser gelöscht werden).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Folgen der Deaktivierung von Cookies",
      paragraphs: [
        "Das Deaktivieren notwendiger Cookies kann dazu führen, dass Anmeldung, Nutzerbereich, Sitzungsschutz, Autorisierung, Formulare oder Grundfunktionen nicht ordnungsgemäß funktionieren.",
      ],
    },
    {
      id: "policy-changes",
      title: "Änderungen der Cookie-Richtlinie",
      paragraphs: [
        "Diese Cookie-Richtlinie kann bei Weiterentwicklung des Dienstes, Anbieterwechseln, Einführung einwilligungspflichtiger Tools oder Gesetzesänderungen aktualisiert werden.",
        "Signed URLs für den zeitlich begrenzten Zugriff auf private Dateien sind keine Cookies und werden in dieser Richtlinie nicht als Cookies beschrieben.",
      ],
    },
  ],
};

const cookiesUk: TransitionalCookiePolicyDocument = {
  locale: "uk",
  sections: [
    {
      id: "operator-details",
      title: "Дані Оператора",
      paragraphs: [
        "Оператором і адміністратором Сервісу є PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Польща, NIP: 7792017326. Контакт з питань cookies і приватності: kontakt@wolnemoce.com, тел.: +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "Що таке cookies і подібні технології",
      paragraphs: [
        "Cookies — це невеликі текстові файли, які браузер зберігає на пристрої користувача. Подібні функції можуть виконувати й інші технології локального зберігання, зокрема механізми сесії входу, мовні налаштування або тимчасові чернетки форм.",
        "Правила зберігання інформації або доступу до неї на кінцевому пристрої користувача визначаються, зокрема, польським Законом про електронні комунікації (ст. 399 PKE) та принципами ePrivacy.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Опціональна аналітика (GA4), маркетинг (Meta Pixel) та Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) використовує банер згоди на cookies за моделлю strict opt-in та механізм Google Consent Mode v2 (режим Basic). Усі опціональні категорії (аналітичні та маркетингові) за замовчуванням вимкнені, а зовнішні скрипти аналітики або маркетингу не завантажуються до надання чинної згоди користувача.",
        "У коді застосунку рекламні сигнали Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) залишаються встановленими на denied; це налаштування стосується виключно сигналів Google у застосунку і не визначає конфігурацію інструментів Meta. Збережений вибір згоди в ключі wm_cookie_consent (cookie та копія в localStorage для синхронізації між вкладками) діє до 180 днів.",
        "Опціональні інструменти можуть запускатися виключно за одночасного виконання двох умов — налаштування відповідного ідентифікатора постачальника у середовищі розгортання та чинної явної згоди користувача (ст. 6 ч. 1 п. a RODO та ст. 399 PKE):",
      ],
      bullets: [
        "Google Analytics 4 (GA4) — вимірювання трафіку та конверсійних подій для оцінки й покращення роботи порталу (виключно після аналітичної згоди та за налаштованого ідентифікатора GA4).",
        "Meta Pixel (Facebook / Instagram) — вимірювання ефективності кампаній у соціальних мережах (виключно після маркетингової згоди та за налаштованого ідентифікатора Meta Pixel).",
      ],
      afterBulletsParagraphs: [
        "За відсутності конфігурації постачальника у середовищі або без згоди користувача ці скрипти не завантажуються.",
      ],
    },
    {
      id: "technology-categories",
      title: "Які категорії технологій використовує портал",
      paragraphs: ["Портал використовує такі категорії браузерних технологій:"],
      bullets: [
        "Необхідні та технічні — потрібні для роботи Сервісу та збереження вибору згоди (wm_cookie_consent, строк дії 180 днів, синхронізація між вкладками).",
        "Безпеки — допомагають захищати обліковий запис, сесію та панель користувача.",
        "Сесійні та входу — підтримують сесію авторизованого користувача (Supabase Auth).",
        "Мовні налаштування — включають cookie wm_locale для збереження обраної мови інтерфейсу.",
        "Форми та панель — підтримують роботу форм на боці браузера, зокрема тимчасові чернетки запитів RFQ.",
        "Автоматична атрибуція кампаній UTM (wm_utm) — тимчасово вимкнена на рівні браузера та застосунку (Safe Mode): застосунок не перехоплює нові параметри UTM з URL, не створює нових записів wm_utm і вибірково видаляє доступні історичні записи wm_utm із cookie та localStorage. Це не залежить від добровільного опитування (referral_source), доступного під час реєстрації або одноразово після входу в панель із можливістю пропуску (збереження відповіді або пропуску запобігає повторному показу), та не означає автоматичного видалення історичних даних UTM із бази даних чи закриття всіх шляхів запису на рівні бази.",
        "Аналітичні та маркетингові (опціональні) — лише за одночасного виконання обох умов: активної конфігурації постачальника у середовищі та чинної згоди користувача в банері cookies (GA4 за аналітичної згоди, Meta Pixel за маркетингової згоди).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth і сесія входу",
      paragraphs: [
        "Сервіс використовує сесійні механізми Supabase Auth для підтримки входу користувача, захисту доступу до панелі та авторизації дій у застосунку. Без цих механізмів вхід і захист облікового запису не працювали б належним чином.",
        "Застосунок використовує @supabase/ssr і адаптер cookies для серверних сесій та middleware. Документ не вказує конкретних назв токенів Supabase, оскільки вони не визначені явно в коді застосунку. Технології Supabase Auth підтримують безпечну сесію авторизованого користувача, включно з токеном доступу та токеном оновлення відповідно до конфігурації.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Постачальники інфраструктури",
      paragraphs: [
        "Постачальники інфраструктури, такі як Vercel та Supabase, можуть використовувати технічні cookies, логи або подібні ідентифікатори, необхідні для роботи, безпеки, маршрутизації, сесій і стабільності сервісу.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Дані форм, облікових записів, пропозицій і RFQ",
      paragraphs: [
        "Дані, що вводяться у формах, облікових записах, профілях компаній, пропозиціях і RFQ (включно з добровільним полем referral_source), не збираються маркетинговими cookies, а обробляються для надання послуги, обслуговування облікового запису, публікації контенту, B2B-комунікації, безпеки, модерації та обробки запитів.",
      ],
    },
    {
      id: "consent-management",
      title: "Згода, відкликання згоди та керування cookies",
      paragraphs: [
        "Необхідні cookies потрібні для функціонування порталу і можуть застосовуватися без окремої згоди в межах закону. Опціональні інструменти аналітики (GA4) чи маркетингу (Meta Pixel) — якщо вони налаштовані в середовищі — запускаються лише після явної згоди користувача в банері cookies (ст. 6 ч. 1 п. a RODO та ст. 399 PKE).",
        "Користувач має право в будь-який момент змінити або відкликати свою згоду без впливу на законність обробки, здійсненої на підставі згоди до її відкликання (ст. 7 ч. 3 RODO), скориставшись кнопкою налаштувань cookies нижче або у футері сторінки, а також налаштуваннями браузера. Після відкликання застосунок блокує подальші опціональні події в поточній сесії та вибірково видаляє доступні на стороні клієнта опціональні cookies (сторонні або HttpOnly cookies можуть потребувати видалення в браузері).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Наслідки вимкнення cookies",
      paragraphs: [
        "Вимкнення необхідних cookies може призвести до некоректної роботи входу, панелі користувача, захисту сесії, авторизації, форм або базових функцій Сервісу.",
      ],
    },
    {
      id: "policy-changes",
      title: "Зміни політики cookies",
      paragraphs: [
        "Політика cookies може оновлюватися у зв’язку з розвитком Сервісу, зміною постачальників, впровадженням інструментів, що потребують згоди, або змінами законодавства.",
        "Signed URLs, що використовуються для тимчасового доступу до приватних файлів, не є cookies і не описуються як cookies у цій політиці.",
      ],
    },
  ],
};

const cookiesEs: TransitionalCookiePolicyDocument = {
  locale: "es",
  sections: [
    {
      id: "operator-details",
      title: "Datos del Operador",
      paragraphs: [
        "El Operador y responsable del Servicio es PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Polonia, NIP: 7792017326. Contacto sobre cookies y privacidad: kontakt@wolnemoce.com, tel.: +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "Qué son las cookies y tecnologías similares",
      paragraphs: [
        "Las cookies son pequeños archivos de texto almacenados en el dispositivo por el navegador. Otras tecnologías de almacenamiento local pueden cumplir funciones similares, como sesiones de inicio de sesión, preferencias de idioma o borradores temporales de formularios.",
        "Las normas relativas al almacenamiento o acceso a información en el equipo terminal se derivan, en particular, de la Ley polaca de comunicaciones electrónicas (art. 399 PKE) y de los principios ePrivacy.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Analítica opcional (GA4), marketing (Meta Pixel) y Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) utiliza un banner de consentimiento de cookies basado en el principio strict opt-in y Google Consent Mode v2 (modo Basic). Todas las categorías opcionales (analítica y marketing) están desmarcadas y desactivadas por defecto, y no se cargan scripts externos de analítica o marketing antes de un consentimiento válido.",
        "En el código de la aplicación, las señales publicitarias de Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) permanecen en estado denied; este ajuste concierne exclusivamente a las señales de Google en la aplicación y no prejuzga la configuración de las herramientas de Meta. La elección guardada en wm_cookie_consent (cookie y copia en localStorage para sincronización entre pestañas) tiene una validez máxima de 180 días.",
        "Las herramientas opcionales solo pueden cargarse cuando se cumplen simultáneamente ambas condiciones — configuración del identificador del proveedor en el entorno de despliegue y consentimiento expreso válido del usuario (art. 6.1.a RGPD y art. 399 PKE):",
      ],
      bullets: [
        "Google Analytics 4 (GA4) — medición de tráfico y eventos de conversión para evaluar y mejorar el funcionamiento del portal (únicamente tras consentimiento analítico y con un identificador GA4 configurado).",
        "Meta Pixel (Facebook / Instagram) — medición de la eficacia de campañas en redes sociales (únicamente tras consentimiento de marketing y con un identificador Meta Pixel configurado).",
      ],
      afterBulletsParagraphs: [
        "En ausencia de configuración del proveedor en el entorno o de consentimiento del usuario, estos scripts no se cargan.",
      ],
    },
    {
      id: "technology-categories",
      title: "Categorías de tecnologías utilizadas por el portal",
      paragraphs: ["El portal utiliza las siguientes categorías de tecnologías de navegador:"],
      bullets: [
        "Necesarias y técnicas — requeridas para el funcionamiento del Servicio y para recordar la elección de consentimiento (wm_cookie_consent, validez de 180 días, sincronización entre pestañas).",
        "Seguridad — ayudan a proteger la cuenta, la sesión y el panel de usuario.",
        "Sesión e inicio de sesión — mantienen la sesión del usuario autenticado (Supabase Auth).",
        "Preferencias de idioma — incluyen la cookie wm_locale para recordar el idioma seleccionado.",
        "Formularios y panel — dan soporte a formularios en el navegador, como borradores temporales de RFQ.",
        "Atribución automática de campañas UTM (wm_utm) — desactivada temporalmente en la capa del navegador y de la aplicación (Safe Mode): la aplicación no captura nuevos parámetros UTM de las URL, no crea nuevas entradas wm_utm y elimina selectivamente las entradas históricas accesibles wm_utm de cookies y localStorage. Esto es independiente de la encuesta voluntaria (referral_source), disponible durante el registro o una sola vez tras iniciar sesión en el panel con opción de omitirla (el registro de la respuesta o de la omisión evita que vuelva a mostrarse), y no implica la eliminación automática de datos históricos UTM en la base de datos ni el cierre de todas las rutas de escritura en la base de datos.",
        "Analítica y marketing (opcionales) — únicamente cuando concurren ambas condiciones: configuración activa del proveedor en el entorno y consentimiento válido del usuario en el banner de cookies (GA4 para consentimiento analítico, Meta Pixel para consentimiento de marketing).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth y sesión de inicio de sesión",
      paragraphs: [
        "El Servicio utiliza los mecanismos de sesión de Supabase Auth para mantener la sesión iniciada, proteger el panel y autorizar acciones dentro de la aplicación. Sin estos mecanismos, el inicio de sesión y la protección de la cuenta no funcionarían correctamente.",
        "La aplicación utiliza @supabase/ssr y un adaptador de cookies para sesiones de servidor y middleware. Este documento no indica nombres concretos de tokens de Supabase porque no están definidos explícitamente en el código de la aplicación. Las tecnologías de Supabase Auth mantienen una sesión segura, incluidos el token de acceso y el token de actualización almacenados conforme a la configuración de la aplicación.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Proveedores de infraestructura",
      paragraphs: [
        "Proveedores de infraestructura como Vercel y Supabase pueden utilizar cookies técnicas, registros o identificadores similares necesarios para el funcionamiento, la seguridad, el enrutamiento, la gestión de sesiones y la estabilidad.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Datos de formularios, cuentas, ofertas y RFQ",
      paragraphs: [
        "Los datos introducidos en formularios, cuentas, perfiles de empresa, ofertas y RFQ (incluido el campo voluntario referral_source) no se recopilan mediante cookies de marketing, sino que se tratan para prestar el servicio B2B, gestionar la cuenta, publicar contenidos, comunicarse, garantizar la seguridad, moderar y atender solicitudes.",
      ],
    },
    {
      id: "consent-management",
      title: "Consentimiento, retirada y gestión de cookies",
      paragraphs: [
        "Las cookies necesarias son imprescindibles para el funcionamiento del portal y pueden utilizarse sin consentimiento separado dentro de los límites legales. Las herramientas opcionales de analítica (GA4) o marketing (Meta Pixel) —si están configuradas en el entorno— solo se activan tras el consentimiento expreso del usuario en el banner de cookies (art. 6.1.a RGPD y art. 399 PKE).",
        "Tiene derecho a modificar o retirar su consentimiento en cualquier momento sin que ello afecte a la licitud del tratamiento basado en el consentimiento previo a su retirada (art. 7.3 RGPD), mediante el botón de configuración de cookies que figura a continuación o en el pie de página, así como en los ajustes de su navegador. Al retirar el consentimiento, la aplicación bloquea nuevos eventos opcionales en la sesión actual y elimina selectivamente las cookies opcionales accesibles desde el cliente (las cookies de terceros o HttpOnly pueden requerir eliminación en el navegador).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Efectos de desactivar las cookies",
      paragraphs: [
        "Desactivar las cookies necesarias puede impedir el correcto funcionamiento del inicio de sesión, el panel de usuario, la protección de sesión, la autorización, los formularios o las funciones básicas del Servicio.",
      ],
    },
    {
      id: "policy-changes",
      title: "Cambios en la política de cookies",
      paragraphs: [
        "Esta Política de cookies puede actualizarse debido al desarrollo del Servicio, cambios de proveedores, incorporación de herramientas sujetas a consentimiento o cambios legales.",
        "Las Signed URLs utilizadas para el acceso temporal a archivos privados no son cookies ni se describen como tales en esta política.",
      ],
    },
  ],
};

const cookiesFr: TransitionalCookiePolicyDocument = {
  locale: "fr",
  sections: [
    {
      id: "operator-details",
      title: "Coordonnées de l’Opérateur",
      paragraphs: [
        "L’Opérateur et responsable du Service est PFConsulting Piotr Fiszer, ul. Promienista 114, 60-142 Poznań, Pologne, NIP : 7792017326. Contact cookies et confidentialité : kontakt@wolnemoce.com, tél. : +48 604 904 150.",
      ],
    },
    {
      id: "cookies-definition",
      title: "Définition des cookies et technologies similaires",
      paragraphs: [
        "Les cookies sont de petits fichiers texte enregistrés sur votre appareil par le navigateur. D’autres technologies de stockage local peuvent remplir des fonctions similaires, notamment les sessions de connexion, les préférences linguistiques ou les brouillons temporaires de formulaires.",
        "Les règles applicables au stockage ou à l’accès aux informations sur l’équipement terminal découlent notamment de la loi polonaise sur les communications électroniques (art. 399 PKE) et des principes ePrivacy.",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "Analytique optionnelle (GA4), marketing (Meta Pixel) et Cookie Consent v2",
      paragraphs: [
        "WolneMoce (https://www.wolnemoce.com) utilise un bandeau de consentement aux cookies en mode strict opt-in ainsi que Google Consent Mode v2 (mode Basic). Toutes les catégories optionnelles (analytique et marketing) sont décochées et désactivées par défaut, et aucun script externe d’analyse ou de marketing n’est chargé avant un consentement valide.",
        "Dans le code applicatif, les signaux publicitaires Google Consent Mode v2 (ad_storage, ad_user_data, ad_personalization) restent définis sur denied ; ce réglage concerne exclusivement les signaux Google côté application et ne préjuge pas de la configuration des outils Meta. Le choix enregistré sous wm_cookie_consent (cookie et copie localStorage pour la synchronisation entre onglets) est valable 180 jours maximum.",
        "Les outils optionnels ne peuvent être chargés que lorsque les deux conditions sont cumulativement réunies — configuration de l’identifiant du fournisseur dans l’environnement de déploiement et consentement exprès valide de l’utilisateur (art. 6(1)(a) RGPD et art. 399 PKE) :",
      ],
      bullets: [
        "Google Analytics 4 (GA4) — mesure du trafic et des événements de conversion afin d’évaluer et d’améliorer le fonctionnement du portail (uniquement après consentement analytique et avec un identifiant GA4 configuré).",
        "Meta Pixel (Facebook / Instagram) — mesure de l’efficacité des campagnes sur les réseaux sociaux (uniquement après consentement marketing et avec un identifiant Meta Pixel configuré).",
      ],
      afterBulletsParagraphs: [
        "Sans configuration du fournisseur dans l’environnement ou sans consentement de l’utilisateur, ces scripts ne sont pas chargés.",
      ],
    },
    {
      id: "technology-categories",
      title: "Catégories de technologies utilisées par le portail",
      paragraphs: ["Le portail utilise les catégories suivantes de technologies navigateur :"],
      bullets: [
        "Nécessaires et techniques — requises pour le fonctionnement du Service et la mémorisation du consentement (wm_cookie_consent, validité 180 jours, synchronisation entre onglets).",
        "Sécurité — contribuent à protéger le compte, la session et l’espace utilisateur.",
        "Session et connexion — maintiennent la session de l’utilisateur connecté (Supabase Auth).",
        "Préférences linguistiques — incluent le cookie wm_locale mémorisant la langue choisie.",
        "Formulaires et espace — prennent en charge les formulaires côté navigateur, par exemple les brouillons temporaires de RFQ.",
        "Attribution automatique des campagnes UTM (wm_utm) — temporairement désactivée au niveau du navigateur et de l’application (Safe Mode) : l’application ne capture pas de nouveaux paramètres UTM depuis les URL, ne crée pas de nouvelles entrées wm_utm et supprime sélectivement les entrées historiques wm_utm accessibles dans les cookies et localStorage. Ce mécanisme est indépendant de l’enquête volontaire (referral_source), proposée lors de l’inscription ou une seule fois après la connexion dans le tableau de bord avec possibilité de l’ignorer (l’enregistrement de la réponse ou de son ignorance évite un nouvel affichage), et n’implique ni la suppression automatique des données UTM historiques en base de données ni la fermeture de tous les chemins d’écriture côté base de données.",
        "Analytique et marketing (optionnelles) — uniquement lorsque les deux conditions sont réunies : configuration active du fournisseur dans l’environnement et consentement valide de l’utilisateur dans le bandeau cookies (GA4 pour l’analytique, Meta Pixel pour le marketing).",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth et session de connexion",
      paragraphs: [
        "Le Service utilise les mécanismes de session Supabase Auth pour maintenir la connexion, sécuriser l’accès au tableau de bord et autoriser les actions dans l’application. Sans ces mécanismes, la connexion et la protection du compte ne fonctionneraient pas correctement.",
        "L’application s’appuie sur @supabase/ssr et un adaptateur de cookies pour les sessions serveur et middleware. Ce document ne mentionne pas les noms exacts des jetons Supabase car ils ne sont pas définis explicitement dans le code applicatif. Les technologies Supabase Auth maintiennent une session sécurisée, incluant le jeton d’accès et le jeton de rafraîchissement stockés conformément à la configuration.",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "Fournisseurs d’infrastructure",
      paragraphs: [
        "Les fournisseurs d’infrastructure tels que Vercel et Supabase peuvent utiliser des cookies techniques, journaux ou identifiants similaires indispensables au fonctionnement, à la sécurité, au routage, aux sessions et à la stabilité.",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "Données des formulaires, comptes, offres et RFQ",
      paragraphs: [
        "Les données renseignées dans les formulaires, comptes, profils d’entreprise, offres et RFQ (y compris le champ volontaire referral_source) ne sont pas collectées par des cookies marketing, mais traitées pour fournir le service B2B, gérer le compte, publier des contenus, communiquer, assurer la sécurité, la modération et le traitement des demandes.",
      ],
    },
    {
      id: "consent-management",
      title: "Consentement, retrait et gestion des cookies",
      paragraphs: [
        "Les cookies nécessaires sont indispensables au fonctionnement du portail et peuvent être utilisés sans consentement distinct dans les limites prévues par la loi. Les outils optionnels d’analytique (GA4) ou de marketing (Meta Pixel) — lorsqu’ils sont configurés dans l’environnement — ne sont activés qu’après consentement exprès dans le bandeau cookies (art. 6(1)(a) RGPD et art. 399 PKE).",
        "Vous disposez du droit de modifier ou de retirer votre consentement à tout moment sans porter atteinte à la licéité du traitement fondé sur le consentement effectué avant ce retrait (art. 7(3) RGPD), à l’aide du bouton de paramètres des cookies ci-dessous ou dans le pied de page, ainsi que dans les paramètres de votre navigateur. En cas de retrait, l’application bloque les nouveaux événements optionnels de la session en cours et supprime sélectivement les cookies optionnels accessibles côté client (les cookies tiers ou HttpOnly peuvent nécessiter une suppression dans le navigateur).",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "Conséquences de la désactivation des cookies",
      paragraphs: [
        "La désactivation des cookies nécessaires peut empêcher le bon fonctionnement de la connexion, du tableau de bord, de la protection de session, de l’autorisation, des formulaires ou des fonctions essentielles du Service.",
      ],
    },
    {
      id: "policy-changes",
      title: "Modifications de la politique cookies",
      paragraphs: [
        "La présente Politique cookies peut être mise à jour en fonction de l’évolution du Service, des prestataires, du déploiement d’outils soumis à consentement ou d’évolutions légales.",
        "Les Signed URLs utilisés pour l’accès temporaire à des fichiers privés ne sont pas des cookies et ne sont pas décrits comme tels dans la présente politique.",
      ],
    },
  ],
};

const cookiesZh: TransitionalCookiePolicyDocument = {
  locale: "zh",
  sections: [
    {
      id: "operator-details",
      title: "运营方信息",
      paragraphs: [
        "本服务的运营方及控制者为 PFConsulting Piotr Fiszer，地址：ul. Promienista 114, 60-142 Poznań, 波兰，税号 (NIP)：7792017326。关于 Cookie 及隐私事宜联系方式：kontakt@wolnemoce.com，电话：+48 604 904 150。",
      ],
    },
    {
      id: "cookies-definition",
      title: "什么是 Cookie 及类似技术",
      paragraphs: [
        "Cookie 是浏览器保存在用户设备上的小型文本文件。其他本地存储技术也可能承担类似功能，例如登录会话机制、语言偏好或浏览器端临时表单草稿。",
        "在用户终端设备上存储信息或访问信息的相关规则，尤其遵循波兰《电子通信法》（含第 399 条 PKE）以及 ePrivacy 原则。",
      ],
    },
    {
      id: "analytics-marketing-consent-mode",
      title: "可选分析（GA4）、营销（Meta Pixel）与 Cookie Consent v2",
      paragraphs: [
        "WolneMoce（https://www.wolnemoce.com）采用严格事前同意（strict opt-in）Cookie 同意横幅以及 Google Consent Mode v2（Basic 模式）。所有可选类别（分析与营销）默认未勾选且处于禁用状态，在获得用户有效同意前不会加载外部统计或营销脚本。",
        "在应用代码中，Google Consent Mode v2 广告信号（ad_storage、ad_user_data、ad_personalization）保持为 denied；该设置仅针对应用端的 Google 信号，并不决定 Meta 工具的配置状态。保存在 wm_cookie_consent（Cookie 及用于跨标签页同步的 localStorage 副本）中的同意选择最长有效 180 天。",
        "可选工具仅在同时满足两项条件时才会被加载 — 部署环境中配置了对应提供方标识符，且用户授予了有效明确同意（GDPR 第 6 条第 1 款 a 项及 PKE 第 399 条）：",
      ],
      bullets: [
        "Google Analytics 4（GA4）— 测量流量与转化事件，以评估和改进平台运行（仅在获得分析类 Cookie 同意且配置 GA4 标识符时启用）。",
        "Meta Pixel（Facebook / Instagram）— 测量社交媒体推广活动效果（仅在获得营销类 Cookie 同意且配置 Meta Pixel 标识符时启用）。",
      ],
      afterBulletsParagraphs: [
        "若部署环境中未配置提供方或未获得用户同意，上述脚本不会被加载。",
      ],
    },
    {
      id: "technology-categories",
      title: "平台使用的技术类别",
      paragraphs: ["本平台使用以下类别的浏览器技术："],
      bullets: [
        "必要与技术类 — 维持本服务正常运行及记住同意选择所必需（wm_cookie_consent，有效期 180 天，支持跨标签页同步）。",
        "安全类 — 协助保护用户账户、会话与后台安全。",
        "会话与登录类 — 维持已登录用户的会话状态（Supabase Auth）。",
        "语言偏好 — 包括用于记住界面语言的 wm_locale Cookie。",
        "表单与面板 — 支持浏览器端表单功能，例如临时 RFQ 草稿。",
        "自动 UTM 活动归因（wm_utm）— 目前在浏览器与应用层暂时停用（Safe Mode）：应用不会从 URL 捕获新的 UTM 参数，不会创建新的 wm_utm 记录，并会选择性清除 Cookie 与 localStorage 中可访问的历史 wm_utm 记录。该机制与注册时或登录后在用户面板中一次性提供的自愿来源问卷（referral_source，可选择跳过；保存回答或跳过记录用于避免再次显示）相互独立，且不代表自动删除数据库中已存储的历史 UTM 数据，也不代表数据库层所有写入路径均已关闭。",
        "分析与营销类（可选）— 仅在同时满足两项条件时启用：部署环境已配置对应提供方，且用户在 Cookie 横幅中授予有效同意（分析同意对应 GA4，营销同意对应 Meta Pixel）。",
      ],
    },
    {
      id: "supabase-auth-session",
      title: "Supabase Auth 与登录会话",
      paragraphs: [
        "本服务使用 Supabase Auth 会话机制来维持用户登录、保护后台访问权限并授权应用内操作。若缺少此类机制，登录与账户保护将无法正常工作。",
        "应用使用 @supabase/ssr 与 Cookie 适配器管理服务端与中间件会话。本文件不列举具体的 Supabase 令牌名称，因为这些名称未在应用代码中硬编码定义。Supabase Auth 技术用于维持已登录用户的安全会话，包括依据应用配置存储的访问令牌和刷新令牌。",
      ],
    },
    {
      id: "infrastructure-providers",
      title: "基础设施提供方",
      paragraphs: [
        "Vercel、Supabase 等基础设施提供方可能使用运行应用、安全防护、路由、会话处理和系统稳定所必需的技术 Cookie、日志或类似标识符。",
      ],
    },
    {
      id: "forms-accounts-rfq",
      title: "表单、账户、报价与 RFQ 数据",
      paragraphs: [
        "用户在表单、账户、企业档案、报价和 RFQ 中填写的数据（包括自愿填写的 referral_source 来源选项）并非通过营销 Cookie 收集，而是用于提供 B2B 服务、账户管理、内容发布、商业沟通、安全保障、内容审核与询价处理。",
      ],
    },
    {
      id: "consent-management",
      title: "同意、撤回同意与 Cookie 管理",
      paragraphs: [
        "必要 Cookie 是平台运行所必需的，在法律允许范围内无需单独同意即可使用。可选的分析（GA4）或营销（Meta Pixel）工具（若已在环境中配置）仅在用户在 Cookie 横幅中明确同意后启用（GDPR 第 6 条第 1 款 a 项及 PKE 第 399 条）。",
        "您有权随时更改或撤回同意，且不影响撤回前基于同意已开展处理的合法性（GDPR 第 7 条第 3 款），可通过下方或页脚的 Cookie 设置按钮操作，也可直接在浏览器设置中管理 Cookie。撤回同意后，应用会阻止当前会话中的后续可选事件，并选择性清除客户端可访问的可选 Cookie（第三方或 HttpOnly Cookie 可能需在浏览器设置中手动清除）。",
      ],
    },
    {
      id: "effects-of-disabling",
      title: "禁用 Cookie 的影响",
      paragraphs: [
        "禁用必要 Cookie 可能导致登录、用户面板、会话保护、权限验证、表单或本服务的基础功能无法正常运行。",
      ],
    },
    {
      id: "policy-changes",
      title: "Cookie 政策变更",
      paragraphs: [
        "本 Cookie 政策可能因本服务发展、服务提供方调整、引入需用户同意的工具或法律变化而更新。",
        "用于限时访问私有文件的 Signed URLs 不属于 Cookie，且不在本政策中作为 Cookie 描述。",
      ],
    },
  ],
};

export const TRANSITIONAL_COOKIE_POLICIES: Record<
  LegalLocale,
  TransitionalCookiePolicyDocument
> = {
  pl: cookiesPl,
  en: cookiesEn,
  de: cookiesDe,
  uk: cookiesUk,
  es: cookiesEs,
  fr: cookiesFr,
  zh: cookiesZh,
};

export function getTransitionalPrivacyPolicyDocument(
  locale: LegalLocale
): TransitionalPrivacyPolicyDocument {
  return TRANSITIONAL_PRIVACY_POLICIES[locale];
}

export function getTransitionalCookiePolicyDocument(
  locale: LegalLocale
): TransitionalCookiePolicyDocument {
  return TRANSITIONAL_COOKIE_POLICIES[locale];
}
