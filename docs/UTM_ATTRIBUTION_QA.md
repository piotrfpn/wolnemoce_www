# Weryfikacja atrybucji rejestracji

Uruchom [sanity-check SQL](../supabase/checks/00042_profile_utm_attribution_sanity.sql) przed i po zastosowaniu migracji `supabase/migrations/20261129155225_profile_utm_attribution.sql` na stagingu. Do testów użyj kont technicznych oraz połączenia z bazą stagingową. Skrypt sanity-check tylko odczytuje metadane i liczbę kont bez profilu.

Migracja korzysta z `SET LOCAL lock_timeout = '5s';` oraz transakcji runnera Supabase CLI. W izolowanym teście z `psql` zastosuj cały plik w jednej transakcji z `--single-transaction -v ON_ERROR_STOP=1`.

## Warunki bazy

- RLS pozostaje aktywne. Definicje polityk i triggerów na `public.profiles` pozostają niezmienione. Na `auth.users` działa `AFTER INSERT FOR EACH ROW` podpięty do `public.handle_new_user()`.
- Odczyt siedmiu prywatnych kolumn atrybucji (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_captured_at`, `referral_source`, `attribution_finalized_at`) przez Data API ma wyłącznie `service_role`. Role `anon` i `authenticated` otrzymują odmowę bezpośredniego odczytu i zapisu tych kolumn, także przy próbie użycia `select=*`. Starsze odczyty przez jawne listy kolumn nadal działają zgodnie z RLS.
- `referral_source` jest chronione zarówno walidacją aplikacyjną (`sanitizeReferralSource`), jak i w funkcjach SQL oraz ograniczeniem `CHECK` (`profiles_referral_source_check`) do 7 dozwolonych wartości: `facebook`, `instagram`, `linkedin`, `google`, `recommendation`, `industry_event`, `other`. Wartość spoza listy jest normalizowana do `NULL` bez przerywania rejestracji.
- Zwykła edycja nazwy, telefonu i e-maila kontaktowego działa. Wzorzec uprawnień kolumnowych odrzuca ustawienie `created_at` przez role API, podanie `role` przy tworzeniu profilu i zmianę `id`. Usuwanie konta przez Auth nadal usuwa profil przez klucz obcy.
- Jedyną rolą Data API z `EXECUTE` na `capture_google_profile_attribution` jest `service_role`. `handle_new_user()` ma odebrane `EXECUTE` dla `public`, `anon`, `authenticated`, `service_role`. Stara sygnatura `save_own_profile_utm` zostaje usunięta.
- Błąd inserta profilu w `handle_new_user()` przerywa transakcję rejestracji (brak osieroconych kont w `auth.users`). Istniejąca tabela `auth_profile_errors` zachowuje historię.

## Zasady first-touch i finalizacji atrybucji

- **Prawdziwy first-touch przed rejestracją (TTL 30 dni):** pierwsza prawidłowa atrybucja UTM zapisana w cookie `wm_utm` i `localStorage` (z jawnym timestampem `expiresAt`) nie jest nadpisywana przez kolejne kampanie w trakcie 30-dniowego okresu ważności. Cookie i `localStorage` pozostają spójne; po wygaśnięciu 30 dni wygasły wpis `localStorage` jest usuwany i kolejna kampania może zostać zapisana jako nowy first-touch.
- **Trwały znacznik finalizacji (`attribution_finalized_at`):**
  - Rejestracja e-mail ustawia `attribution_finalized_at = now()` natychmiast w `handle_new_user()` — również przy braku UTM i `referral_source`.
  - Po migracji PKCE `finalize_google_signup_attribution(...)` finalizuje wyłącznie przepływ tworzący konto Google, również przy braku UTM i `referral_source`. Dopasowuje ID użytkownika i jednorazowy skrót kodu PKCE oraz parametrów z chwili rozpoczęcia OAuth. Skrót pochodzi z odroczonego triggera na `auth.users` i wygasa po 10 minutach. Ważność kodu PKCE nadal sprawdza Supabase Auth.
  - Kolejne logowanie Google oraz konto historyczne bez dowodu nie mogą uzupełnić pustej atrybucji. Przerwany callback może pozostawić `attribution_finalized_at = NULL`. Ponowienie tego samego przepływu może zakończyć atrybucję tylko, jeśli Supabase nadal akceptuje jego oryginalny kod.
  - Callback używa wartości powiązanych przy starcie OAuth, w tym first-touch odczytanego wtedy przez przycisk. Późniejsze cookie ani sam parametr w URL nie stanowią dowodu. Problem z RPC pozostawia działającą sesję. Starsze `capture_google_profile_attribution(...)` zwraca `false` i nie zapisuje danych.

## Matryca testów (U-01 – U-07)

| ID | Scenariusz | Oczekiwany wynik |
| --- | --- | --- |
| **U-01** | Pre-migracja (`503` guard) + sanity-check po migracji + Advisors | Przed migracją `/api/admin/utm-export` zwraca `503` (`Cache-Control: no-store`), `/admin/pozyskanie` pokazuje baner z nazwą `20261129155225_profile_utm_attribution.sql`. Po migracji: sanity-check PASS, `0` nowych WARN w Security Advisors, konta historyczne mają `NULL`. |
| **U-02** | Rejestracja e-mail (z UTM + `referral_source`, z samym `referral_source`, bez danych, z nieprawidłowym `referral_source`) | E-mail z UTM + dozwolonym `referral_source` zapisuje 4 UTM, `utm_captured_at != NULL`, `referral_source`, `attribution_finalized_at != NULL`, `role = 'user'`. Samo `referral_source` zostawia `utm_captured_at = NULL`, ale ustawia `attribution_finalized_at`. Brak danych daje wszystkie 6 pól `NULL` + `attribution_finalized_at != NULL`. Nieprawidłowe `referral_source` normalizuje się do `NULL`, a bezpośredni `INSERT`/`UPDATE` spoza 7 wartości odrzuca `profiles_referral_source_check`. |
| **U-03** | Google OAuth | Wykonaj scenariusze PKCE opisane poniżej. |
| **U-04** | Prawdziwy first-touch między dwiema kampaniami + wygaśnięcie 30 dni + ponowne logowanie + edycja profilu | Wejście 1 (`?utm_source=camp1`) → wejście 2 (`?utm_source=camp2`) w ramach 30 dni zachowuje `camp1` w cookie, `localStorage` i przy rejestracji. Po wygaśnięciu 30 dni (brak cookie + przeterminowane `expiresAt` w `localStorage`) `localStorage` jest czyszczone i `camp2` zapisuje się jako nowy first-touch. Ponowne logowanie nie zmienia atrybucji. Edycja `full_name`/`phone`/`contact_email` w `/panel/ustawienia` działa poprawnie. |
| **U-05** | Brak dostępu dla `anon` i zwykłego użytkownika | `/rest/v1/profiles?select=utm_source`, `select=attribution_finalized_at` i `select=*` dla `anon`/`authenticated` → `401` (`42501`). Obie sygnatury RPC są niedostępne dla `anon` i `authenticated`. `/admin/pozyskanie` przekierowuje zwykłego użytkownika na `/panel`. `/api/admin/utm-export` zwraca `401` bez sesji i `403` dla zwykłego użytkownika, z `Cache-Control: no-store`. |
| **U-06** | Raport administratora + filtry + eksport CSV (ochrona formula injection) | `/admin/pozyskanie` wyświetla KPI, podziały, filtry (`source`, `campaign`, `onlyUtm`) i `Skąd o nas wie?`. `/api/admin/utm-export` zwraca `200`, UTF-8 BOM, `Cache-Control: no-store`; filtr bez wyników daje sam nagłówek; wartości z `=`, `+`, `-`, `@`, pełnoszerokościowym `＝` lub `\t`/`\u200B` przed prefiksem są prefiksowane apostrofem (`'`). |
| **U-07** | Obsługa 6 języków (`pl`, `en`, `de`, `fr`, `es`, `uk`) | Pole `referralSourceLabel` i 7 opcji `referralOptions` renderują się w każdym z 6 języków i zapisują kanoniczną wartość z 7-elementowej allowlisty. |

## Akceptacja poprawki PKCE

Scenariusze przeglądarkowe wykonaj na kontach testowych z czystym cookie i localStorage, zapisując wynik odczytu profilu przed i po próbie. Jeżeli używasz istniejącego konta Google, jego usunięcie wymaga odrębnej akceptacji oraz zachowania dowodów i sprawdzenia danych biznesowych. Testy na lokalnym PostgreSQL z syntetycznym przebiegiem transakcji i testy callbacku z zastąpionym SDK nie zastępują prób z Google.

| Nr | Próba | Warunek PASS |
| --- | --- | --- |
| 1 | Google z UTM. Wejdź na `/rejestracja` przez kampanię A, następnie B i dokończ rejestrację. | Profil zawiera kampanię A i czas finalizacji. |
| 2 | Na świeżym koncie zmień LinkedIn na Facebook bezpośrednio przed kliknięciem Google. | `referral_source = facebook`. |
| 3 | Utwórz świeże konto Google z `/rejestracja` bez parametrów i bez deklarowanego źródła. | Sześć pól atrybucji ma `NULL`, `attribution_finalized_at` jest ustawiony. |
| 4 | W ciągu 15 minut wyloguj się i wejdź przez `/logowanie?utm_source=late-google&utm_campaign=sprint4-late`. | Te same wartości i dokładnie ten sam znacznik finalizacji. |
| 5 | Na lokalnej aplikacji wskazującej staging zablokuj żądanie powrotne do `/auth/callback` w przeglądarce. Odczytem potwierdź istnienie nowego konta. Odblokuj callback i rozpocznij nowe logowanie z kampanią. | Logowanie działa, a wszystkie pola i znacznik pozostają `NULL`. |
| 6 | W lokalnym teście callbacku wymuś błąd lub timeout RPC po udanym PKCE. | Użytkownik zachowuje sesję i przekierowanie. Późniejsze logowanie nie finalizuje profilu danymi nowej kampanii. |
| 7 | Uruchom dwa przepływy tego samego konta w niezależnych kontekstach, następnie ponów callback. W lokalnym teście SQL wykonaj też dwa wywołania finalizacji w równoległych sesjach. | Jedynie przepływ tworzący konto może zapisać atrybucję. Przy równoległych RPC co najwyżej jedno zwraca `true`. Powtórzenie nie zmienia danych. |
| 8 | Lokalnie sprawdź brak dowodu, inny skrót, upływ ważności i zmianę parametrów callbacku. | Brak zapisu. Brak lub błąd atrybucji nie unieważnia sesji. |
| 9 | Rejestracja e-mail istniejącym formularzem na stagingu. | Powstaje profil `user`, finalizacja i dozwolone wartości działają jak wcześniej. |
| 10 | Sprawdź ACL i spróbuj odczytu tabeli oraz wywołania obu RPC jako `anon` i zwykły użytkownik w ramach autoryzacji stagingu. | Brak dostępu. Stara sygnatura dostępna dla `service_role` zwraca `false` bez zmiany profilu. |

W odizolowanym PostgreSQL sprawdź dodatkowo brak i wieloznaczność przepływu przy `COMMIT`, niedostępną wymaganą kolumnę, błąd zapisu oraz blokadę prywatnej tabeli. Trigger ogranicza czas oczekiwania na pojedynczą blokadę do 100 ms i przechwytuje zwykłe błędy. Lokalny test zwykłego `COMMIT` zakończył się zapisem konta bez dowodu po `55P03`. Wymuszenie wykonania triggera poleceniem `SET CONSTRAINTS ALL IMMEDIATE` z krótszym `statement_timeout` dało `57014` i rollback konta. Jeśli trigger otrzyma `57014` albo `assert_failure`, wyjątek wyjdzie poza jego handler. Zerwanie sesji również może przerwać transakcję Auth. Limit blokady działa osobno dla każdego oczekiwania.

## Wdrożenie i wyłączenie awaryjne

1. Porównaj wersję z `/auth/v1/health` z odpowiadającym tagiem GoTrue. Po aktualizacji sprawdź wspólną transakcję tworzenia konta i przypisania przepływu, zachowanie `redirect_to` i usunięcie rekordu po wymianie kodu. Uruchom sanity-check i na stagingu wykonaj udaną rejestrację oraz próbę 5. Zapisuj jedynie wyniki logiczne i pola atrybucji, bez kodów, skrótów i tokenów.
2. Przed produkcyjnym wdrożeniem sprawdź historię migracji i dostępność nowego schematu `private`. Jeżeli baza ma jeszcze pięć kanonicznych migracji, zaplanuj najpierw `20261129155225_profile_utm_attribution.sql`, a zaraz po niej poprawkę PKCE, przed wdrożeniem nowej aplikacji. Gdy pierwsza migracja UTM jest już w historii, zastosuj tylko `20261130191352_google_signup_attribution_pkce.sql` jako jedną transakcję. Następnie sprawdź sanity-check i cache PostgREST. Dotychczasowy klient `capture_google_profile_attribution(...)` otrzyma `false` z tej samej sygnatury. Starszy klient `save_own_profile_utm(...)` traktuje brak tej funkcji po pierwszej migracji UTM jako błąd pomocniczej operacji. Rejestracje Google w okresie przejściowym mogą mieć pustą atrybucję.
3. Wgraj nową aplikację i wykonaj próby akceptacyjne. Produkcja wymaga uprzedniego PASS na stagingu i osobnej zgody. Cofnięcie samej aplikacji zachowuje bezpieczną starą sygnaturę.
4. W ramach zatwierdzonego cleanup operator może wykonać `DELETE FROM private.google_signup_flow WHERE expires_at <= CURRENT_TIMESTAMP`. Wygaśnięcie blokuje użycie dowodu od razu. Usunięcie konta usuwa dowód przez FK, a skuteczna finalizacja usuwa go w tej samej transakcji co zapis profilu.

Awaryjnie operator będący właścicielem funkcji może wyłączyć tylko atrybucję Google w jednej transakcji. Po wyłączeniu sprawdź rejestrację Google i e-mail. Starą funkcję zachowaj jako no-op.

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION private.remember_google_signup_flow()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$ BEGIN RETURN NEW; END; $$;
REVOKE EXECUTE ON FUNCTION public.finalize_google_signup_attribution(uuid, text, text, text, text, text, text)
  FROM service_role;
COMMIT;
```
