import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyPl: CookiePolicyDocument = {
  locale: "pl",
  inventory: [
    {
      name: "sb-* (cookies sesyjne Supabase Auth)",
      purpose: "Utrzymanie sesji zalogowanego użytkownika, obsługa przepływu PKCE, autoryzacja dostępu do panelu i ochrona konta.",
      category: "Niezbędne / bezpieczeństwa",
      storage: "Cookie HTTP (zarządzane przez @supabase/ssr)",
      dataScope: "Token dostępu, token odświeżania oraz dane stanu sesji uwierzytelniania.",
      retention: "Zgodnie z konfiguracją sesji Supabase Auth (do wylogowania lub wygaśnięcia sesji).",
      triggerCondition: "Logowanie, rejestracja lub korzystanie z chronionych obszarów portalu.",
      removalCondition: "Wylogowanie użytkownika, wygaśnięcie sesji lub ręczne usunięcie cookies w przeglądarce.",
      provider: "Supabase (własna domena aplikacji)",
    },
    {
      name: "wm_locale",
      purpose: "Zapamiętanie wybranego języka interfejsu portalu oraz spójnego języka w panelu użytkownika.",
      category: "Niezbędne / funkcjonalne (preferencja języka)",
      storage: "Cookie przeglądarki",
      dataScope: "Kod języka: pl, en, de, uk, es, fr lub zh.",
      retention: "365 dni (31 536 000 s).",
      triggerCondition: "Wybór wersji językowej przez użytkownika lub przejście do panelu z wybranego locale.",
      removalCondition: "Wygaśnięcie po 365 dniach lub usunięcie cookies w ustawieniach przeglądarki.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "wm_cookie_consent",
      purpose: "Zapisanie wyboru użytkownika w banerze cookies, kontrola ważności zgody (schemat V3) i synchronizacja stanu między kartami.",
      category: "Niezbędne (rozliczalność wyboru zgody)",
      storage: "Cookie przeglądarki (źródło obowiązkowe) + kopia w localStorage",
      dataScope: "Wersja schematu (3), flagi zgód (necessary, analytics, marketing), status aktywności dostawców, daty updatedAt i expiresAt.",
      retention: "180 dni (parametr techniczny aplikacji, niewynikający z ustawowego terminu).",
      triggerCondition: "Zapisanie wyboru w banerze lub w panelu „Ustawienia cookies”.",
      removalCondition: "Wygaśnięcie po 180 dniach, zmiana wyboru, usunięcie danych witryny w przeglądarce lub unieważnienie przy błędzie zapisu.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Tymczasowe zachowanie roboczej treści zapytania ofertowego (RFQ) podczas przejścia między widokiem oferty a pełnym formularzem RFQ.",
      category: "Niezbędne / funkcjonalne (formularz na żądanie użytkownika)",
      storage: "sessionStorage przeglądarki",
      dataScope: "Robocze pola formularza RFQ powiązane z wybranym offerId (bez zapisu do cookies marketingowych).",
      retention: "Wyłącznie czas trwania bieżącej sesji karty przeglądarki.",
      triggerCondition: "Wypełnienie wstępnego formularza RFQ przez użytkownika.",
      removalCondition: "Wysłanie formularza RFQ, wyczyszczenie szkicu lub zamknięcie karty przeglądarki.",
      provider: "WolneMoce (first-party)",
    },
    {
      name: "wm_utm",
      purpose: "Opcjonalna własna atrybucja źródła kampanii marketingowej dla rejestracji przez e-mail.",
      category: "Opcjonalne — marketingowe",
      storage: "Cookie przeglądarki + kopia w localStorage (koperta UTM V2)",
      dataScope: "Wyłącznie 4 pola: utm_source, utm_medium, utm_campaign, utm_content oraz metadane wersji (2), powiązania ze zgodą V3 i terminu ważności.",
      retention: "Maksymalnie 30 dni, nie dłużej niż data wygaśnięcia aktualnej zgody marketingowej (180 dni).",
      triggerCondition: "Wyłącznie po uprzedniej, ważnej zgodzie marketingowej V3 i obecności parametrów UTM w bieżącym adresie URL.",
      removalCondition: "Odmowa, wycofanie lub wygaśnięcie zgody marketingowej, zdarzenie usunięcia zgody w innej karcie albo upływ terminu ważności (30 dni).",
      provider: "WolneMoce (first-party)",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "Operator serwisu i kontakt",
      paragraphs: [
        `Operatorem portalu ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) oraz administratorem powiązanych danych jest ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `W sprawach dotyczących plików cookies, technologii przechowywania w przeglądarce oraz prywatności można kontaktować się pod adresem e-mail: ${LEGAL_CONTROLLER.email} lub telefonicznie: ${LEGAL_CONTROLLER.phone}.`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "Czym są cookies i podstawy prawne ich stosowania",
      paragraphs: [
        "Pliki cookies to niewielkie pliki tekstowe zapisywane na urządzeniu końcowym użytkownika przez przeglądarkę internetową. Podobne funkcje pełnią mechanizmy pamięci przeglądarki, takie jak localStorage i sessionStorage.",
        "Przechowywanie informacji lub uzyskiwanie dostępu do informacji już przechowywanej w urządzeniu końcowym użytkownika podlega w szczególności przepisom art. 399 oraz art. 400 ustawy z dnia 12 lipca 2024 r. — Prawo komunikacji elektronicznej (PKE), a w zakresie przetwarzania danych osobowych — przepisom Rozporządzenia Parlamentu Europejskiego i Rady (UE) 2016/679 (RODO).",
        "Technologie ściśle niezbędne do świadczenia usługi żądanej przez użytkownika (np. utrzymanie sesji logowania, preferencja języka, zapis decyzji zgody lub tymczasowy szkic formularza RFQ) są stosowane bez wymagania odrębnej zgody marketingowej. Technologie opcjonalne wymagają uprzedniej, świadomej i dobrowolnej zgody użytkownika (model strict opt-in).",
      ],
    },
    {
      id: "technology-inventory",
      title: "Wykaz faktycznie stosowanych technologii w portalu",
      paragraphs: [
        "Poniższa tabela przedstawia pełny wykaz plików cookies oraz mechanizmów localStorage i sessionStorage rzeczywiście zaimplementowanych i aktywnych w aktualnym kodzie portalu. Dokument nie opisuje narzędzi nieaktywnych jako działających.",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mechanizm zgód cookies (schemat V3) i zasady ważności",
      paragraphs: [
        "Portal stosuje mechanizm zgód oparty na zasadzie strict opt-in w wersjonowanym schemacie V3 (CONSENT_SCHEMA_VERSION = 3). Wszystkie kategorie opcjonalne (analityczna i marketingowa) są domyślnie odznaczone do czasu świadomego wyboru użytkownika.",
      ],
      bullets: [
        "Okres ważności zapisu zgody wynosi 180 dni. Jest to przyjęty parametr techniczny aplikacji, a nie termin narzucony przez przepisy prawa.",
        "Obowiązkowym źródłem ważnej, utrwalonej zgody jest cookie wm_cookie_consent, wspierane kopią w localStorage na potrzeby synchronizacji pomiędzy kartami przeglądarki. W przypadku braku cookie, uszkodzenia danych, wygaśnięcia lub niespójności między magazynami aplikacja działa w trybie bezpiecznym (fail-closed) i nie uruchamia opcjonalnych mechanizmów.",
        "Użytkownik może zaakceptować wybrane kategorie, odrzucić wszystkie kategorie opcjonalne, a także w dowolnym momencie zmienić lub wycofać swoją zgodę.",
        "W przypadku istotnej zmiany zakresu lub celu przetwarzania (np. wprowadzenia nowego celu w ramach kategorii) podnoszona jest wersja schematu zgody, co powoduje unieważnienie wcześniejszej zgody i ponowne wyświetlenie prośby o wybór.",
        "Ograniczenia przeglądarek: jeżeli ustawienia przeglądarki lub rozszerzenia jednocześnie blokują zapis i usunięcie plików cookies oraz localStorage, aplikacja blokuje opcjonalne mechanizmy w bieżącej sesji (runtime denial lock) i wyświetla komunikat błędu, jednak po ręcznym przeładowaniu strony nie może zagwarantować trwałego usunięcia danych zablokowanych przez samą przeglądarkę.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Opcjonalna atrybucja kampanii UTM (koperta V2)",
      paragraphs: [
        "Własna atrybucja UTM służy wyłącznie do pomiaru, z jakiej kampanii marketingowej użytkownik trafił do rejestracji konta w portalu. Mechanizm UTM jest traktowany jako opcjonalna technologia marketingowa i działa zgodnie z następującym kontraktem technicznym:",
      ],
      bullets: [
        "Wymagana zgoda: parametry UTM nie są zapisywane w cookie ani w localStorage przed udzieleniem ważnej zgody marketingowej w schemacie V3. Brak zgody lub zgoda wyłącznie analityczna oznaczają całkowity brak zapisu i odczytu UTM.",
        "Format i minimalny zakres danych: dane są przechowywane wyłącznie w wersjonowanej kopercie UTM V2 powiązanej z datą aktualnej zgody V3 i obejmują maksymalnie cztery pola: utm_source, utm_medium, utm_campaign oraz utm_content (bez kopiowania całego adresu URL i bez tokenów OAuth).",
        "Retencja: maksymalnie 30 dni od przechwycenia, jednak nigdy dłużej niż data wygaśnięcia aktualnej zgody marketingowej (180 dni). Sam odczyt nie przedłuża terminu ważności.",
        "Brak odzyskiwania danych historycznych: historyczne zapisy bez wersji V2 lub pochodzące sprzed aktualnej zgody są odrzucane i nie są przywracane.",
        "Walidacja przy rejestracji przez e-mail: przed wysłaniem formularza rejestracji przeglądarka oraz serwer ponownie weryfikują ważność zgody V3 i spójność koperty UTM V2. Brak atrybucji nigdy nie blokuje rejestracji ani logowania.",
        "Brak automatycznej atrybucji dla Google OAuth: rejestracja i logowanie przez Google OAuth nie przekazują ani nie zapisują parametrów utm_* w bazie danych.",
        "Niezależna dobrowolna ankieta: pole wyboru „Skąd o nas wiesz?” (referral_source) w formularzu rejestracji jest dobrowolną deklaracją użytkownika, a nie plikiem cookie, i działa niezależnie od zgody marketingowej.",
      ],
      afterBulletsParagraphs: [
        "Rozróżnienie urządzenia i bazy danych: odmowa, wycofanie lub wygaśnięcie zgody marketingowej usuwa lokalny zapis wm_utm z cookie i localStorage przeglądarki oraz zatrzymuje dalszą atrybucję. Nie powoduje to jednak automatycznego usunięcia parametrów UTM, które mogły zostać wcześniej zapisane w bazie danych Supabase podczas ukończonej rejestracji przez e-mail. Żądanie usunięcia danych zapisanych w bazie można zgłosić na adres kontakt@wolnemoce.com (szczegóły w Polityce prywatności).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status narzędzi zewnętrznych (analityka, reklama, uwierzytelnianie)",
      paragraphs: [
        "Aby uniknąć jakichkolwiek nieporozumień co do faktycznego zakresu śledzenia, poniżej wyraźnie rozróżniono mechanizmy własne oraz narzędzia zewnętrzne:",
      ],
      bullets: [
        "Własna atrybucja UTM (WolneMoce first-party) — zaimplementowana jako opcjonalna funkcja marketingowa, uruchamiana wyłącznie po ważnej zgodzie marketingowej V3.",
        "Google Analytics 4 (GA4) — obecnie NIEAKTYWNY. Brak identyfikatora pomiarowego w środowisku produkcyjnym; w kodzie przygotowano jedynie tryb Basic Consent Mode (strict opt-in, brak ładowania skryptu przed zgodą analityczną oraz stałe zablokowanie sygnałów reklamowych ad_storage, ad_user_data i ad_personalization).",
        "Meta Pixel — obecnie NIEAKTYWNY. Brak identyfikatora Pixela w środowisku produkcyjnym; w kodzie przygotowano ścisły mechanizm strict opt-in i obsługę wycofania zgody.",
        "Google OAuth — mechanizm opcjonalnego uwierzytelniania (logowania i rejestracji), a nie narzędzie analityki czy marketingu; nie realizuje automatycznej atrybucji UTM.",
        "Vercel Web Analytics — pakiet nie jest zainstalowany ani zintegrowany w kodzie aplikacji (brak skryptu pomiarowego w przeglądarce); status ustawienia po stronie panelu platformy Vercel podlega odrębnemu potwierdzeniu i wyłączeniu decyzją właściciela.",
      ],
      afterBulletsParagraphs: [
        "Wyrażenie zgody marketingowej w banerze cookies dotyczy wyłącznie opisanej wyżej kategorii (obecnie własnej atrybucji UTM) i nie oznacza zgody na Google Ads, newsletter, marketing bezpośredni e-mail/SMS ani przekazywanie danych do nieaktywnych dostawców. Przyszła aktywacja GA4, Meta Pixel lub innych narzędzi zewnętrznych wymaga osobnej decyzji, przeglądu zakresu informacji oraz aktualizacji zgód.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infrastruktura oraz linki Signed URLs",
      paragraphs: [
        "Mechanizmy sesyjne Supabase Auth (@supabase/ssr) są niezbędne do utrzymania zalogowania, zabezpieczenia dostępu do panelu użytkownika oraz ochrony formularzy przed nieuprawnionym dostępem.",
        "Dostawcy infrastruktury (Vercel i Supabase) mogą wykorzystywać techniczne mechanizmy sieciowe i logi serwerowe konieczne do routingu, dostępności oraz ochrony przed atakami i nadużyciami.",
        "Czasowe linki dostępowe (Signed URLs) stosowane do bezpiecznego pobierania prywatnych załączników RFQ i zdjęć nie są plikami cookies ani mechanizmami śledzącymi.",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "Zarządzanie zgodami i usuwanie plików cookies",
      paragraphs: [
        "Użytkownik może w każdej chwili otworzyć panel ustawień, zmienić wybrane kategorie lub całkowicie wycofać wcześniej udzieloną zgodę bez wpływu na możliwość korzystania z podstawowych funkcji portalu.",
        "Po wycofaniu zgody aplikacja selektywnie usuwa dostępne dla siebie opcjonalne pliki cookies i wpisy lokalne powiązane z wycofaną kategorią (m.in. wm_utm przy wycofaniu zgody marketingowej, a w przypadku przyszłego uruchomienia narzędzi zewnętrznych również dostępne dla aplikacji cookies analityczne i marketingowe takie jak _ga, _ga_*, _gid, _gat, _fbp, _fbc), bez naruszania cookies sesyjnych Supabase, preferencji języka wm_locale ani roboczych szkiców RFQ.",
        "Aplikacja nie ma technicznej możliwości bezpośredniego usuwania plików cookies należących do zewnętrznych domen innych dostawców ani cookies oznaczonych flagą HttpOnly — użytkownik może je dodatkowo usunąć bezpośrednio w ustawieniach swojej przeglądarki internetowej.",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "Skutki wyłączenia cookies i pamięci przeglądarki",
      paragraphs: [
        "Odmowa lub wycofanie zgód opcjonalnych nie ogranicza dostępu do wyszukiwarki ofert, publikacji zapytań, rejestracji konta, logowania przez e-mail ani logowania przez Google OAuth.",
        "Wyłączenie w ustawieniach przeglądarki plików cookies ściśle niezbędnych lub pamięci lokalnej może natomiast uniemożliwić prawidłowe logowanie, utrzymanie sesji w panelu użytkownika, zapamiętanie wyboru języka lub trwałe zapisanie decyzji dotyczącej banera cookies.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Zmiany Polityki cookies i wersjonowanie",
      paragraphs: [
        "Polityka cookies posiada identyfikator dokumentu, numer wersji oraz datę obowiązywania ujawnione w nagłówku. Dokument jest aktualizowany przed wprowadzeniem nowych kategorii technologii, zmianą dostawców lub aktywacją narzędzi wymagających zgody użytkownika.",
        "Historia wcześniejszych wersji dokumentu jest przechowywana w repozytorium projektu w celach rozliczalności.",
      ],
    },
  ],
};
