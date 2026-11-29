# Archiwum historycznych migracji `00001`–`00040`

Ten katalog zawiera 40 oryginalnych plików migracji (`00001_initial_schema.sql` – `00040_capacity_request_interests_my_history.sql`) zachowanych bajt-w-bajt z historii przed Sprintem 2.

## Dlaczego poza `supabase/migrations/`?
- Wszystkie zmiany schematu z `00001`–`00040` zostały wcześniej wdrożone na produkcji (częściowo przez SQL Editor bez wpisu w `schema_migrations`, a 5 z nich pod timestampami majowymi `20260522150703`–`20260523115222`).
- Pełny stan schematu sprzed Sprintu 2 jest ujęty w kanonicznej migracji bazowej `supabase/migrations/20261128114351_baseline_v1.sql` (`270386 B`, `SHA-256: 13cad25175fe848b6b6543ee99e6eac8364472a8083f9fa2493cbe7fda223ca5`).
- Przeniesienie poza `supabase/migrations/` gwarantuje, że Supabase CLI nigdy nie spróbuje ponownie wykonać starych plików 5-cyfrowych na istniejących bazach ani nie nadpisze zabezpieczeń P0-A, P0-B i P1/P2.

## Mapowanie 5 historycznych wpisów produkcyjnych z maja 2026
| Wersja prod (`schema_migrations`) | Nazwa prod | Plik historyczny |
|---|---|---|
| `20260522150703` | `contact_messages_and_rfq_unread` | `00014_contact_messages_and_rfq_unread.sql` |
| `20260522174945` | `00015_company_contact_settings` | `00015_company_contact_settings.sql` |
| `20260522184256` | `00016_moderation_hardening` | `00016_moderation_hardening.sql` |
| `20260522191508` | `00017_offer_images_moderation` | `00017_offer_images_moderation.sql` |
| `20260523115222` | `company_gus_details` | `00019_company_gus_details.sql` |
