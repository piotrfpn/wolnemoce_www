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
      purpose: "Zapisanie wyboru użytkownika w banerze cookies, kontrola ważności decyzji (schemat V3) i synchronizacja stanu między kartami.",
      category: "Niezbędne (zapis wyboru zgody)",
      storage: "Cookie przeglądarki (źródło obowiązkowe) + kopia w localStorage",
      dataScope: "Wersja schematu (3), status kategorii (niezbędne, analityczne, marketingowe), status aktywności narzędzi oraz daty zapisu i wygaśnięcia.",
      retention: "Okres ważności zgody wynosi 180 dni (parametr techniczny aplikacji, niewynikający z ustawy). Cookie ma natywny czas życia 180 dni, natomiast localStorage nie wygasa automatycznie w przeglądarce — po wygaśnięciu aplikacja odrzuca nieważną zgodę i nie wykorzystuje jej dalej, ale sam odczyt nie usuwa fizycznie wpisu z localStorage.",
      triggerCondition: "Zapisanie wyboru w banerze lub w panelu „Ustawienia cookies”.",
      removalCondition: "Wygaśnięcie ważności po 180 dniach (brak dalszego użycia), fizyczne zastąpienie przy zapisie nowego wyboru, unieważnienie przy błędzie zapisu albo ręczne usunięcie danych witryny przez użytkownika w przeglądarce.",
      provider: "WolneMoce (własna domena)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Tymczasowe zachowanie roboczej treści zapytania ofertowego (RFQ) podczas przejścia między widokiem oferty a pełnym formularzem RFQ.",
      category: "Niezbędne / funkcjonalne (formularz na żądanie użytkownika)",
      storage: "sessionStorage przeglądarki",
      dataScope: "Robocze pola formularza RFQ powiązane z wybraną ofertą (bez zapisu do cookies marketingowych).",
      retention: "Wyłącznie czas trwania bieżącej sesji karty przeglądarki.",
      triggerCondition: "Wypełnienie wstępnego formularza RFQ przez użytkownika.",
      removalCondition: "Wysłanie formularza RFQ, wyczyszczenie szkicu lub zamknięcie karty przeglądarki.",
      provider: "WolneMoce (własna domena)",
    },
    {
      name: "wm_utm",
      purpose: "Mechanizm historyczny — automatyczna atrybucja kampanii UTM jest obecnie czasowo wyłączona; wpis podlega wyłącznie selektywnemu czyszczeniu starszych danych.",
      category: "Opcjonalne — marketingowe (OBECNIE NIEAKTYWNE / czyszczenie historyczne)",
      storage: "Cookie przeglądarki + kopia w localStorage (koperta UTM V2 przy przyszłej aktywacji)",
      dataScope: "Obecnie nie są zapisywane żadne nowe dane. Docelowo (wyłącznie po ewentualnej przyszłej aktywacji) najwyżej 4 pola: utm_source, utm_medium, utm_campaign, utm_content oraz metadane ważności.",
      retention: "Obecnie brak nowego zapisu — starsze wpisy są selektywnie usuwane przy uruchomieniu aplikacji (pamięć localStorage nie ma natywnego TTL przeglądarki, dlatego usuwa je aplikacja). W przypadku przyszłej aktywacji: maksymalnie 30 dni (natywny czas życia cookie), nigdy dłużej niż 180-dniowa ważność zgody.",
      triggerCondition: "Obecnie NIEURUCHAMIANE (tryb ochronny OFF — brak tworzenia nowych wpisów niezależnie od zgody).",
      removalCondition: "Automatyczne selektywne usuwanie przez aplikację w trybie ochronnym (w granicach możliwości przeglądarki) lub ręczne usunięcie danych witryny przez użytkownika.",
      provider: "WolneMoce (własna domena)",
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
        "Poniższa tabela przedstawia pełny wykaz plików cookies oraz mechanizmów pamięci przeglądarki stosowanych w portalu, z wyraźnym oznaczeniem technologii obecnie nieaktywnych (w tym czasowo wyłączonego mechanizmu wm_utm podlegającego wyłącznie czyszczeniu).",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mechanizm zgód cookies (schemat V3) i zasady ważności",
      paragraphs: [
        "Portal stosuje mechanizm zgód oparty na zasadzie strict opt-in w wersjonowanym schemacie V3. Ponieważ obecnie wszystkie opcjonalne narzędzia (analityka GA4, Meta Pixel oraz automatyczna atrybucja UTM) są nieaktywne, portal korzysta wyłącznie z technologii niezbędnych i nie zbiera zgód na nieokreślone przyszłe cele.",
      ],
      bullets: [
        "Okres ważności zapisu decyzji wynosi 180 dni (jest to parametr techniczny aplikacji, a nie termin wymagany przez prawo). Cookie wm_cookie_consent posiada natywny czas życia 180 dni, natomiast kopia w localStorage nie wygasa samoczynnie w przeglądarce — po upływie ważności aplikacja odrzuca nieważną zgodę i nie wykorzystuje jej dalej (ponownie wyświetlając prośbę o wybór), lecz sam odczyt nie usuwa fizycznie wpisu z localStorage; fizyczne usunięcie lub zastąpienie następuje przy zapisie nowego wyboru, unieważnieniu przy błędzie zapisu albo ręcznym wyczyszczeniu danych witryny przez użytkownika. Odrębnie aplikacja wykonuje selektywne fizyczne czyszczenie historycznego wpisu wm_utm z cookie i localStorage w granicach możliwości przeglądarki.",
        "Podstawowym źródłem zapisanego wyboru jest cookie wm_cookie_consent, wspierane kopią w localStorage do synchronizacji pomiędzy kartami przeglądarki. W przypadku braku cookie, uszkodzenia, wygaśnięcia lub rozbieżności między zapisami aplikacja nie uruchamia żadnych opcjonalnych narzędzi.",
        "Wszystkie kategorie opcjonalne są domyślnie odznaczone, a gdy w danej kategorii nie działa żadne narzędzie — pozostają nieaktywne. Użytkownik może w każdej chwili otworzyć ustawienia cookies i potwierdzić wybór wyłącznie niezbędnych technologii.",
        "Ewentualne uruchomienie jakiegokolwiek narzędzia analitycznego lub marketingowego w przyszłości albo zmiana celu przetwarzania wymaga wcześniejszej aktualizacji informacji oraz uzyskania nowej, wyraźnej zgody użytkownika — wcześniejsze ustawienia nie stanowią automatycznego upoważnienia.",
        "Ograniczenia przeglądarek: jeżeli ustawienia przeglądarki lub rozszerzenia blokują zapis lub usuwanie cookies i pamięci localStorage, aplikacja blokuje opcjonalne narzędzia w bieżącej sesji i wyświetla komunikat o błędzie, ale nie może zagwarantować trwałego fizycznego usunięcia danych zablokowanych przez samą przeglądarkę.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Czasowo wyłączona atrybucja kampanii UTM (koperta V2)",
      paragraphs: [
        "Automatyczna atrybucja kampanii UTM jest przygotowaną funkcją marketingową, która obecnie pozostaje czasowo wyłączona w trybie ochronnym. Portal nie uruchamia jej ani po stronie przeglądarki, ani w obsługiwanych procesach serwerowych rejestracji:",
      ],
      bullets: [
        "Brak nowego zapisu: portal nie przechwytuje nowych parametrów UTM z adresów stron i nie zapisuje nowych wpisów wm_utm w cookie ani w localStorage — nawet jeśli użytkownik wcześniej udzielił zgody marketingowej.",
        "Selektywne czyszczenie historycznych wpisów: przy uruchomieniu aplikacji ewentualne starsze wpisy wm_utm z cookie i localStorage są selektywnie usuwane (w granicach możliwości technicznych przeglądarki), bez naruszania sesji logowania, preferencji języka wm_locale, zapisu zgody wm_cookie_consent ani szkiców RFQ i bez modyfikowania adresów URL.",
        "Ochrona rejestracji e-mail i Google OAuth: w trybie ochronnym serwer ignoruje parametry UTM przy rejestracji przez e-mail, a rejestracja i logowanie przez Google OAuth nie wykonują automatycznej atrybucji UTM. Brak atrybucji nie wpływa na zakładanie konta ani logowanie.",
        "Niezależna dobrowolna ankieta: użytkownik może podczas rejestracji lub jednorazowo po zalogowaniu w panelu dobrowolnie wskazać źródło informacji o serwisie (pytanie „Skąd o nas wiesz?” / referral_source). Udzielenie odpowiedzi nie jest obowiązkowe, a ankietę można pominąć. Zapis odpowiedzi lub informacji o pominięciu nie jest plikiem cookie, działa niezależnie i służy również zapobieganiu ponownemu wyświetlaniu ankiety.",
        "Zasady przewidziane na wypadek przyszłej aktywacji: zabezpieczony kod (zgoda marketingowa V3, koperta UTM V2 obejmująca maksymalnie 4 pola utm_source, utm_medium, utm_campaign, utm_content, maksymalny okres ważności 30 dni nieprzekraczający 180-dniowej ważności zgody, zakaz odzyskiwania historycznych wpisów) pozostaje nieaktywny i nie może zostać włączony parametrem URL, cookie ani zmienną środowiskową.",
      ],
      afterBulletsParagraphs: [
        "Rozróżnienie urządzenia i bazy danych Supabase: czasowe wyłączenie UTM oraz czyszczenie lokalnego wpisu wm_utm w przeglądarce nie oznacza, że portal nigdy wcześniej nie przetwarzał UTM ani że historyczne zapisy zostały automatycznie usunięte z bazy danych Supabase. Dla kont utworzonych wcześniej mogą nadal istnieć historyczne pola UTM w bazie; wniosek o ich usunięcie można zgłosić na adres kontakt@wolnemoce.com (szczegóły w Polityce prywatności).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status narzędzi zewnętrznych (analityka, reklama, uwierzytelnianie)",
      paragraphs: [
        "Aby uniknąć jakichkolwiek nieporozumień co do faktycznego zakresu śledzenia, poniżej wyraźnie rozróżniono mechanizmy własne oraz narzędzia zewnętrzne:",
      ],
      bullets: [
        "Własna atrybucja UTM (WolneMoce) — obecnie CZASOWO NIEAKTYWNA (tryb ochronny OFF; brak nowego zapisu, wyłącznie selektywne czyszczenie starszych wpisów przeglądarkowych).",
        "Google Analytics 4 (GA4) — obecnie NIEAKTYWNY. Brak identyfikatora pomiarowego w środowisku produkcyjnym; w kodzie przygotowano jedynie tryb Basic Consent Mode (strict opt-in, brak ładowania skryptu przed zgodą analityczną oraz stałe zablokowanie sygnałów reklamowych ad_storage, ad_user_data i ad_personalization).",
        "Meta Pixel — obecnie NIEAKTYWNY. Brak identyfikatora Pixela w środowisku produkcyjnym; w kodzie przygotowano ścisły mechanizm strict opt-in i obsługę wycofania zgody.",
        "Google OAuth — mechanizm opcjonalnego uwierzytelniania (logowania i rejestracji), a nie narzędzie analityki czy marketingu; nie realizuje automatycznej atrybucji UTM.",
        "Vercel Web Analytics — pakiet nie jest zainstalowany ani zintegrowany w kodzie aplikacji (brak skryptu pomiarowego w przeglądarce); status ustawienia po stronie panelu platformy Vercel podlega odrębnemu potwierdzeniu i wyłączeniu decyzją właściciela.",
      ],
      afterBulletsParagraphs: [
        "Ustawienia banera cookies nigdy nie oznaczają zgody na Google Ads, newsletter, marketing bezpośredni e-mail/SMS ani przekazywanie danych do nieaktywnych dostawców. Przyszła aktywacja UTM, GA4, Meta Pixel lub innych narzędzi wymaga osobnej decyzji, aktualizacji informacji i nowej zgody użytkownika.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infrastruktura oraz linki Signed URLs",
      paragraphs: [
        "Mechanizmy sesyjne Supabase Auth są niezbędne do utrzymania zalogowania, zabezpieczenia dostępu do panelu użytkownika oraz ochrony formularzy przed nieuprawnionym dostępem.",
        "Dostawcy infrastruktury (Vercel i Supabase) mogą przetwarzać techniczne parametry sieciowe i logi serwerowe konieczne do routingu, dostępności oraz ochrony przed atakami i nadużyciami.",
        "Publiczne zdjęcia przykładowych realizacji firm przechowywane są w publicznym zasobie Supabase Storage (company-project-images) bez czasowych linków. Czasowe linki dostępowe (Signed URLs) są stosowane wyłącznie dla prywatnych załączników RFQ i nie są plikami cookies ani mechanizmami śledzącymi.",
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
