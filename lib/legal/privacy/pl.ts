import {
  LEGAL_CONTROLLER,
  type PrivacyPolicyDocument,
} from "../governance";

export const privacyPolicyPl: PrivacyPolicyDocument = {
  locale: "pl",
  sections: [
    {
      id: "controller-and-contact",
      title: "Administrator danych i kontakt",
      paragraphs: [
        `Administratorem danych osobowych przetwarzanych w ramach portalu ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) jest ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `W sprawach dotyczących ochrony danych osobowych oraz realizacji praw wynikających z RODO można kontaktować się bezpośrednio z Administratorem pod adresem e-mail: ${LEGAL_CONTROLLER.email} lub telefonicznie: ${LEGAL_CONTROLLER.phone}.`,
        "Administrator nie wyznaczył Inspektora Ochrony Danych (IOD); wszelkie zgłoszenia dotyczące prywatności rozpatrywane są bezpośrednio przez wskazany kanał kontaktowy.",
      ],
    },
    {
      id: "scope-and-b2b-model",
      title: "Zakres dokumentu i charakter B2B portalu",
      paragraphs: [
        `Niniejsza Polityka prywatności opisuje zasady przetwarzania danych osobowych w serwisie ${LEGAL_CONTROLLER.domain}, łączącym przedsiębiorstwa poszukujące kooperantów i podwykonawców z zakładami dysponującymi wolnymi mocami produkcyjnymi.`,
        "WolneMoce działa w modelu B2B (business-to-business). Choć dane samych osób prawnych co do zasady nie stanowią danych osobowych, w praktyce korzystania z portalu przetwarzane są dane osób fizycznych — w szczególności przedsiębiorców prowadzących jednoosobową działalność gospodarczą, członków zarządów, właścicieli, pełnomocników, pracowników oraz osób kontaktowych reprezentujących przedsiębiorstwa.",
        "Zasady korzystania z plików cookies i technologii lokalnego przechowywania w przeglądarce zostały szczegółowo opisane w odrębnej Polityce cookies.",
      ],
    },
    {
      id: "data-subjects",
      title: "Kategorie osób, których dane dotyczą",
      paragraphs: [
        "Przetwarzanie danych w portalu może dotyczyć w szczególności następujących kategorii osób:",
      ],
      bullets: [
        "właścicieli firm oraz przedsiębiorców prowadzących jednoosobową działalność gospodarczą,",
        "pracowników, reprezentantów i operatorów kont firmowych,",
        "osób kontaktowych wskazanych w profilach firm, ofertach oraz zapytaniach ofertowych (RFQ),",
        "użytkowników publikujących zapytania produkcyjne oraz firm zgłaszających zainteresowanie takimi zapytaniami,",
        "osób kontaktujących się z Administratorem za pośrednictwem formularza kontaktowego, poczty e-mail lub telefonu, w tym osób zgłaszających naruszenia.",
      ],
    },
    {
      id: "data-categories",
      title: "Kategorie przetwarzanych danych",
      paragraphs: [
        "Zakres przetwarzanych danych zależy od funkcji portalu, z których korzysta użytkownik:",
      ],
      bullets: [
        "dane identyfikacyjne i kontaktowe: imię i nazwisko, służbowy lub podany adres e-mail, numer telefonu, stanowisko oraz dane osoby kontaktowej,",
        "dane przedsiębiorstwa: nazwa firmy, NIP, REGON, KRS, adres siedziby, branża, zakres usług, opis działalności, strona WWW oraz dane pobrane na żądanie użytkownika z publicznego rejestru GUS (REGON) po numerze NIP,",
        "treści biznesowe: oferty wolnych mocy produkcyjnych, opisy i zdjęcia przykładowych realizacji, zapytania ofertowe (RFQ), zapytania produkcyjne (tytuł, branża, rodzaj usługi, opis potrzeby, parametry, termin, ogólna lokalizacja, preferowany region i opcjonalny budżet) oraz zgłoszenia zainteresowania,",
        "załączniki RFQ i metadane plików przesyłanych w ramach zapytań,",
        "dobrowolna odpowiedź w ankiecie źródła pozyskania („Skąd o nas wiesz?” — pole referral_source) lub informacja o jej pominięciu, podawane niezależnie od zgody marketingowej,",
        "opcjonalne dane atrybucji kampanii UTM (utm_source, utm_medium, utm_campaign, utm_content) — funkcja jest obecnie czasowo wyłączona w trybie ochronnym (portal nie zapisuje nowych danych UTM w obsługiwanych procesach rejestracji); w bazie danych mogą jednak nadal znajdować się historyczne zapisy UTM z wcześniejszego okresu działania serwisu,",
        "dane techniczne i uwierzytelniania: identyfikatory konta Supabase (np. user_id, company_id), dane sesji, logi serwera, adres IP, informacje o przeglądarce oraz statusy moderacji i notatki administracyjne.",
      ],
      afterBulletsParagraphs: [
        "Portal nie obsługuje obecnie płatności online ani kart płatniczych (integracja Stripe nie jest aktywna). Jeżeli płatności lub fakturowanie zostaną uruchomione w przyszłości, Polityka prywatności zostanie zaktualizowana przed ich wdrożeniem.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Cele i podstawy prawne przetwarzania",
      paragraphs: [
        "Administrator przypisuje odrębną podstawę prawną do każdego celu przetwarzania. Akceptacja Regulaminu serwisu nie stanowi zbiorczej zgody na wszystkie operacje przetwarzania danych, a osoba reprezentująca przedsiębiorstwo nie jest automatycznie utożsamiana ze stroną umowy zawieranej przez to przedsiębiorstwo.",
      ],
      bullets: [
        "Obsługa konta użytkownika i świadczenie usług elektronicznych portalu: art. 6 ust. 1 lit. b RODO (wobec przedsiębiorcy będącego osobą fizyczną zawierającą umowę o świadczenie usług) albo art. 6 ust. 1 lit. f RODO (wobec pracowników i reprezentantów osób prawnych — prawnie uzasadniony interes polegający na wykonaniu umowy B2B z reprezentowanym podmiotem i obsłudze konta).",
        "Prowadzenie profilu firmy, publikacja ofert, zapytań produkcyjnych, obsługa RFQ, zgłoszeń zainteresowania oraz uzupełnianie danych rejestrowych z GUS na żądanie użytkownika: art. 6 ust. 1 lit. b RODO lub art. 6 ust. 1 lit. f RODO (realizacja funkcjonalności portalu B2B i komunikacji między przedsiębiorcami).",
        "Obsługa załączników RFQ i czasowego dostępu do plików prywatnych (Signed URLs): art. 6 ust. 1 lit. b RODO lub art. 6 ust. 1 lit. f RODO (zapewnienie bezpiecznej wymiany dokumentacji biznesowej).",
        "Bezpieczeństwo IT, logi techniczne, moderacja treści, przeciwdziałanie nadużyciom oraz operacyjne powiadomienia dla administratorów portalu: art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes Administratora polegający na ochronie serwisu, kont i użytkowników).",
        "Obsługa formularza kontaktowego, zgłoszeń naruszeń, reklamacji oraz zapytań dotyczących usług partnerskich (np. Credos lub LogiMarket — wyłącznie na wyraźne zapytanie użytkownika): art. 6 ust. 1 lit. b RODO (działania przed zawarciem umowy) lub art. 6 ust. 1 lit. f RODO (obsługa korespondencji biznesowej).",
        "Dobrowolna ankieta „Skąd o nas wiesz?” (referral_source): art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes w postaci podstawowej, zagregowanej oceny kanałów dotarcia portalu na podstawie informacji dobrowolnie przekazanej przez użytkownika).",
        "Opcjonalna atrybucja marketingowa UTM (obecnie czasowo wyłączona): w przypadku ewentualnego ponownego uruchomienia w przyszłości — wyłącznie na podstawie uprzedniej, dobrowolnej zgody użytkownika (art. 6 ust. 1 lit. a RODO) w związku z art. 399 Prawa komunikacji elektronicznej; dla ewentualnych historycznych zapisów w bazie danych użytkownik może w każdej chwili żądać ich usunięcia.",
        "Ustalenie, dochodzenie lub obrona roszczeń: art. 6 ust. 1 lit. f RODO.",
        "Obowiązki prawne, księgowe i podatkowe (wyłącznie w zakresie, w jakim wystąpią rozliczenia lub ustawowy obowiązek przechowywania dokumentów): art. 6 ust. 1 lit. c RODO.",
      ],
    },
    {
      id: "production-requests-and-visibility",
      title: "Zapytania produkcyjne, zgłoszenia zainteresowania i widoczność danych",
      paragraphs: [
        "W publicznych widokach zapytań produkcyjnych prezentowane są wyłącznie informacje potrzebne do oceny zakresu zlecenia, takie jak tytuł, branża, rodzaj usługi, opis potrzeby, parametry, termin, ogólna lokalizacja, opcjonalny budżet oraz publiczny status zapytania.",
        "Widok publiczny nie ujawnia danych kontaktowych zlecającego, wewnętrznych identyfikatorów technicznych (user_id, company_id, capacity_request_id), notatek administracyjnych ani powodów odrzucenia treści w moderacji.",
        "Po zgłoszeniu zainteresowania zapytaniem produkcyjnym ograniczone informacje o firmie zgłaszającej zainteresowanie (nazwa firmy, ogólna lokalizacja, branża, status weryfikacji oraz data zgłoszenia) są udostępniane autorowi zapytania w panelu użytkownika w celu oceny potencjalnej współpracy B2B. Szczegółowe dane kontaktowe nie są automatycznie publikowane publicznie.",
        "Zakres weryfikacji przedsiębiorstw: przetwarzanie danych rejestrowych w celu weryfikacji firmy oraz ewentualne oznaczenie przedsiębiorstwa jako „Zweryfikowane” oznacza wyłącznie przeprowadzenie przez Operatora weryfikacji jego danych rejestrowych. Weryfikacja ta nie stanowi rekomendacji przedsiębiorstwa, potwierdzenia jego wiarygodności handlowej, wypłacalności, zdolności produkcyjnych, kompetencji technicznych ani certyfikatów i uprawnień, jak również nie stanowi gwarancji jakości produktów lub usług ani realizacji zobowiązań handlowych.",
      ],
    },
    {
      id: "company-projects",
      title: "Opisy i zdjęcia przykładowych realizacji",
      paragraphs: [
        "Użytkownik lub firma może dodać w profilu opisy i zdjęcia przykładowych realizacji, które po przejściu moderacji mogą być widoczne publicznie na stronie profilu firmy.",
      ],
      bullets: [
        "Zdjęcia przykładowych realizacji są przechowywane w publicznym zasobie plikowym (publiczny bucket Supabase Storage company-project-images) przeznaczonym do publicznej prezentacji na stronie profilu firmy — nie są plikami prywatnymi i nie wymagają czasowych linków dostępowych.",
        "Użytkownik nie powinien zamieszczać danych osobowych osób trzecich, danych klientów ani materiałów objętych NDA bez wymaganej podstawy prawnej lub zgody.",
        "Zakres publikowanych informacji powinien ograniczać się do danych, które przedsiębiorstwo ma prawo ujawnić publicznie.",
      ],
    },
    {
      id: "utm-attribution-and-no-ad-profiling",
      title: "Czasowo wyłączona atrybucja UTM i brak profilowania reklamowego",
      paragraphs: [
        "Portal nie uruchamia obecnie zewnętrznych narzędzi analitycznych ani reklamowych: Google Analytics 4 (GA4) oraz Meta Pixel są nieaktywne i nie zbierają danych. Serwis nie prowadzi profilowania reklamowego, remarketingu ani sprzedaży danych podmiotom reklamowym.",
        "Automatyczna atrybucja kampanii UTM (parametry utm_source, utm_medium, utm_campaign, utm_content) jest przygotowaną funkcją, która obecnie pozostaje czasowo wyłączona. Portal nie przechwytuje nowych parametrów UTM z adresów stron, nie zapisuje nowych wpisów wm_utm na urządzeniu użytkownika i nie zapisuje nowych danych UTM w obsługiwanych procesach rejestracji przez e-mail ani Google OAuth — niezależnie od wcześniejszych ustawień zgód. Starsze zapisy wm_utm w przeglądarce są selektywnie usuwane przez aplikację, o ile ustawienia przeglądarki na to pozwalają.",
        "Użytkownik może podczas rejestracji lub jednorazowo po zalogowaniu w panelu dobrowolnie wskazać źródło informacji o serwisie (ankieta „Skąd o nas wiesz?” — referral_source). Udzielenie odpowiedzi nie jest obowiązkowe, a ankietę można pominąć. Zapis odpowiedzi lub informacji o pominięciu służy również zapobieganiu ponownemu wyświetlaniu ankiety.",
        "Dane historyczne w bazie danych: wyłączenie funkcji UTM nie oznacza, że portal nigdy wcześniej nie zapisywał danych UTM ani że historyczne zapisy zostały automatycznie usunięte z bazy Supabase. Dla kont utworzonych wcześniej mogą nadal istnieć historyczne dane atrybucji w metadanych konta oraz w tabeli profili. W celu usunięcia historycznych danych UTM ze swojego konta można złożyć wniosek pod adresem kontakt@wolnemoce.com. Ewentualne ponowne uruchomienie atrybucji UTM w przyszłości wymaga odrębnej decyzji, ustalenia zasad rozliczalności i retencji oraz nowej informacji dla użytkowników.",
      ],
    },
    {
      id: "operational-logs-notifications-and-security",
      title: "Dane operacyjne, logi i powiadomienia administracyjne",
      paragraphs: [
        "Dla zapewnienia stabilności i bezpieczeństwa serwis przetwarza dane techniczne i operacyjne wynikające z bieżącego działania aplikacji, w tym logi serwera, podstawowe zdarzenia techniczne, statusy moderacji oraz mechanizmy ochrony przed nadużyciami.",
        "Dla zalogowanych i uprawnionych administratorów portalu mogą działać operacyjne powiadomienia push w przeglądarce (Web Push) informujące o nowych zgłoszeniach kontaktowych, rejestracjach lub aktywności wymagającej moderacji. Mechanizm ten nie instaluje powiadomień push ani plików śledzących na urządzeniach użytkowników końcowych portalu.",
        "Przetwarzanie operacyjne służy wyłącznie utrzymaniu, bezpieczeństwu i moderacji portalu B2B, a nie reklamowemu śledzeniu użytkowników.",
      ],
    },
    {
      id: "recipients-and-providers",
      title: "Odbiorcy danych i dostawcy usług",
      paragraphs: [
        "Dane osobowe mogą być przekazywane wyłącznie w zakresie niezbędnym do realizacji opisanych celów następującym kategoriom odbiorców i dostawców faktycznie wykorzystywanych w portalu:",
      ],
      bullets: [
        "Supabase — hosting bazy danych PostgreSQL, uwierzytelnianie użytkowników (Supabase Auth) oraz przechowywanie plików (zarówno publicznych zdjęć prezentacyjnych, jak i prywatnych załączników RFQ),",
        "Vercel — hosting aplikacji internetowej, routing brzegowy i logi techniczne serwera (usługa Vercel Web Analytics nie jest zintegrowana w kodzie aplikacji),",
        "Google (Google OAuth) — wyłącznie w przypadku wyboru przez użytkownika opcjonalnego logowania lub rejestracji za pośrednictwem konta Google (mechanizm uwierzytelniania, bez przekazywania atrybucji UTM),",
        "dostawca poczty elektronicznej SMTP — obsługa wysyłki wiadomości transakcyjnych, powiadomień o zapytaniach oraz odpowiedzi na formularz kontaktowy,",
        "Główny Urząd Statystyczny (publiczne API rejestru REGON) — pobieranie jawnych danych rejestrowych przedsiębiorcy po numerze NIP wyłącznie na żądanie użytkownika,",
        "LanguageTool (api.languagetool.org) — opcjonalne sprawdzanie pisowni tekstu w języku polskim, wyłącznie gdy użytkownik skorzysta z funkcji sprawdzania pisowni w formularzu profilu firmy lub oferty,",
        "usługi dostarczania powiadomień push przeglądarek — wyłącznie dla operacyjnych powiadomień kierowanych do uprawnionych administratorów portalu,",
        "partnerzy biznesowi (np. Credos lub LogiMarket) — wyłącznie wtedy, gdy użytkownik świadomie wyśle zapytanie dotyczące usługi partnerskiej w formularzu kontaktowym, w zakresie niezbędnym do obsługi tego zapytania,",
        "doradcy prawni, biuro księgowe oraz organy publiczne — wyłącznie gdy wynika to z obowiązków prawnych lub ochrony roszczeń.",
      ],
      afterBulletsParagraphs: [
        "Dostawcy obecnie nieaktywni: Google Analytics 4 (GA4), Meta Pixel, Stripe oraz Resend nie są aktualnie aktywnie wykorzystywani do przetwarzania danych użytkowników portalu. Ewentualne uruchomienie któregokolwiek z tych narzędzi w przyszłości nastąpi dopiero po odrębnej aktualizacji dokumentacji oraz — gdy jest to wymagane — uzyskaniu odrębnej zgody użytkownika.",
      ],
    },
    {
      id: "international-transfers",
      title: "Przekazywanie danych poza Europejski Obszar Gospodarczy (EOG)",
      paragraphs: [
        "W związku z korzystaniem z międzynarodowych dostawców infrastruktury technicznej i uwierzytelniania (w szczególności Vercel, Supabase lub Google przy logowaniu OAuth) część danych może być przetwarzana poza Europejskim Obszarem Gospodarczym (EOG).",
        "W przypadku przekazywania danych poza EOG Administrator dąży do zapewnienia, aby transfer odbywał się z zastosowaniem odpowiednich instrumentów prawnych przewidzianych w rozdziale V RODO (art. 44–49 RODO), takich jak decyzje Komisji Europejskiej stwierdzające odpowiedni stopień ochrony lub Standardowe Klauzule Umowne (SCC), odpowiednio do warunków świadczenia usług danego dostawcy.",
        "Szczegółowe informacje o aktualnych zabezpieczeniach transferu stosowanych przez dostawców można uzyskać, kontaktując się z Administratorem pod adresem kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "data-retention",
      title: "Okres przechowywania danych",
      paragraphs: [
        "Administrator stosuje zasadę ograniczenia przechowywania, rozróżniając dane lokalne w przeglądarce oraz dane zapisane w infrastrukturze serwerowej:",
      ],
      bullets: [
        "dane konta, profilu firmy, ofert, zapytań produkcyjnych, zgłoszeń zainteresowania i RFQ: przez okres korzystania z serwisu i istnienia konta, a po jego usunięciu lub zakończeniu współpracy — przez okres niezbędny do realizacji obowiązków prawnych oraz ustalenia, dochodzenia lub obrony roszczeń,",
        "dane zapisane w przeglądarce użytkownika: preferencja języka (wm_locale) — cookie z natywnym czasem życia 365 dni; decyzja z banera cookies (wm_cookie_consent) — okres ważności 180 dni dla cookie oraz kopia w pamięci localStorage (pamięć localStorage nie wygasa samoczynnie w przeglądarce; po upływie 180 dni aplikacja odrzuca nieważną zgodę i nie wykorzystuje jej dalej, lecz sam odczyt nie usuwa fizycznie wpisu z localStorage — fizyczne usunięcie lub zastąpienie następuje po zapisaniu nowego wyboru, unieważnieniu przy błędzie zapisu albo ręcznym wyczyszczeniu danych witryny przez użytkownika); tymczasowy szkic RFQ w pamięci sesji karty — do wysłania formularza lub zamknięcia karty; historyczny wpis wm_utm — funkcja czasowo wyłączona (nie są tworzone nowe zapisy, natomiast starsze wpisy wm_utm są selektywnie usuwane przez aplikację z cookie i localStorage w granicach możliwości przeglądarki; w przypadku przyszłego przywrócenia funkcji maksymalny termin ważności wynosi 30 dni i nie przekracza 180-dniowej ważności zgody),",
        "historyczne dane atrybucji UTM zapisane wcześniej w bazie danych Supabase: w trybie ochronnym portal nie zapisuje nowych danych UTM w obsługiwanych procesach rejestracji; istniejące wcześniejsze zapisy nie są jeszcze automatycznie usuwane i pozostają w bazie do czasu usunięcia konta, uwzględnienia wniosku użytkownika o usunięcie lub wdrożenia procedury retencji i anonimizacji,",
        "korespondencja kontaktowa i zgłoszenia: przez okres niezbędny do załatwienia sprawy oraz zabezpieczenia ewentualnych roszczeń,",
        "logi techniczne i bezpieczeństwa: przez okres niezbędny do utrzymania bezpieczeństwa, diagnostyki błędów i przeciwdziałania nadużyciom,",
        "dokumentacja księgowa i podatkowa (jeżeli w przyszłości powstaną rozliczenia płatne): przez okres wymagany przepisami prawa podatkowego i rachunkowego.",
      ],
    },
    {
      id: "user-rights",
      title: "Prawa osób, których dane dotyczą",
      paragraphs: [
        "Na zasadach określonych w RODO każdej osobie, której dane dotyczą, przysługują następujące prawa:",
      ],
      bullets: [
        "prawo dostępu do danych osobowych oraz uzyskania ich kopii (art. 15 RODO),",
        "prawo do sprostowania danych nieprawidłowych lub uzupełnienia danych niekompletnych (art. 16 RODO),",
        "prawo do usunięcia danych — tzw. prawo do bycia zapomnianym (art. 17 RODO),",
        "prawo do ograniczenia przetwarzania danych (art. 18 RODO),",
        "prawo do przenoszenia danych — w zakresie, w jakim przetwarzanie odbywa się w sposób zautomatyzowany na podstawie zgody lub umowy (art. 20 RODO),",
        "prawo do wniesienia sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie Administratora (art. 21 RODO),",
        "prawo do wycofania zgody w dowolnym momencie, bez wpływu na zgodność z prawem przetwarzania dokonanego przed jej wycofaniem (art. 7 ust. 3 RODO),",
        "prawo do wniesienia skargi do organu nadzorczego — w Polsce do Prezesa Urzędu Ochrony Danych Osobowych (UODO), a w przypadku osób z innych państw UE także do właściwego krajowego organu nadzorczego.",
      ],
      afterBulletsParagraphs: [
        `Portal nie udostępnia obecnie w pełni zautomatyzowanego panelu samoobsługowej realizacji wszystkich praw RODO. Wnioski dotyczące realizacji praw można składać bezpośrednio na adres e-mail: ${LEGAL_CONTROLLER.email} (lub telefonicznie: ${LEGAL_CONTROLLER.phone}). Zgodami na cookies i atrybucję UTM na urządzeniu można ponadto zarządzać w każdej chwili poprzez przycisk „Ustawienia cookies” w stopce portalu.`,
      ],
    },
    {
      id: "voluntariness-and-automated-decisions",
      title: "Dobrowolność podania danych i brak zautomatyzowanego podejmowania decyzji",
      paragraphs: [
        "Podanie danych oznaczonych jako wymagane w formularzach rejestracji, profilu firmy, ofert, zapytań produkcyjnych, RFQ i kontaktu jest dobrowolne, lecz niezbędne do skorzystania z tych funkcji. Podanie odpowiedzi w ankiecie „Skąd o nas wiesz?” oraz wyrażenie opcjonalnych zgód w banerze cookies jest w pełni dobrowolne i nie warunkuje założenia konta ani korzystania z portalu.",
        "Administrator nie podejmuje wobec użytkowników decyzji opartych wyłącznie na zautomatyzowanym przetwarzaniu, w tym profilowaniu, które wywoływałyby skutki prawne lub w podobny sposób istotnie na nich wpływały (art. 22 RODO).",
      ],
    },
    {
      id: "security-and-rfq-attachments",
      title: "Bezpieczeństwo danych oraz załączniki RFQ",
      paragraphs: [
        "Administrator stosuje adekwatne do ryzyka środki techniczne i organizacyjne, w tym szyfrowaną transmisję danych, uwierzytelnianie użytkowników oraz kontrolę dostępu na poziomie bazy danych. Publiczne zdjęcia realizacji firm przechowywane są w odrębnym zasobie publicznym, natomiast prywatne załączniki RFQ przechowywane są w zasobach prywatnych i udostępniane wyłącznie przez ograniczone czasowo linki dostępowe (Signed URLs).",
        "Użytkownik powinien chronić dane dostępowe do swojego konta i nie udostępniać tymczasowych linków do załączników osobom nieuprawnionym.",
        "W ramach zapytań ofertowych (RFQ) użytkownik nie powinien przesyłać nadmiarowych danych osobowych ani dokumentacji, do której udostępnienia nie posiada uprawnień. Użytkownik odpowiada za legalność przekazania rysunków technicznych, specyfikacji i innych załączników.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Zmiany Polityki prywatności i wersjonowanie",
      paragraphs: [
        "Polityka prywatności posiada numer wersji oraz datę obowiązywania ujawnione w nagłówku dokumentu. Dokument może być aktualizowany w przypadku rozwoju funkcjonalności portalu, zmiany dostawców, uruchomienia nowych narzędzi (np. płatności lub analityki zewnętrznej) albo zmian przepisów prawa.",
        "O istotnych zmianach zasad przetwarzania danych Administrator informuje w serwisie oraz — w uzasadnionych przypadkach — drogą elektroniczną. Poprzednie wersje dokumentu są zachowywane w historii zmian repozytorium projektu w celach rozliczalności.",
      ],
    },
  ],
};
