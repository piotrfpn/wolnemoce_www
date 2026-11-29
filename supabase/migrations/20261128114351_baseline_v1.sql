DO $wm_staging_gate$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class r JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='public' AND r.relkind IN ('r','p'))
     OR EXISTS (SELECT 1 FROM auth.users)
     OR EXISTS (SELECT 1 FROM storage.buckets)
     OR EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND policyname='wm_baseline_permissions_probe') THEN
    RAISE EXCEPTION 'WolneMoce staging must be empty before BASELINE V1';
  END IF;
END
$wm_staging_gate$;

-- Hosted staging preserves its restrictive defaults for future objects.
-- WolneMoce BASELINE V1. Production definition before 00042.

-- For an empty staging database or the disposable local verifier. No business rows.

SET LOCAL search_path = public, extensions, pg_catalog;

SET LOCAL check_function_bodies = off;

DO $baseline$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL OR to_regclass('public.firmy') IS NOT NULL THEN
    RAISE EXCEPTION 'Baseline requires a blank Supabase application schema';
  END IF;
END
$baseline$;

CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions" VERSION '1.11';

CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "public" VERSION '1.6';

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions" VERSION '1.3';

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions" VERSION '1.1';

GRANT USAGE ON SCHEMA public TO PUBLIC, postgres, anon, authenticated, service_role;




CREATE TYPE "public"."inquiry_status" AS ENUM ('pending', 'responded', 'completed', 'cancelled');

CREATE TYPE "public"."offer_status" AS ENUM ('draft', 'pending', 'active', 'rejected', 'archived');

CREATE TYPE "public"."user_role" AS ENUM ('admin', 'vendor', 'user');

CREATE TYPE "public"."wm_ad_status" AS ENUM ('draft', 'pending', 'active', 'paused', 'expired', 'rejected');

CREATE TYPE "public"."wm_address_type" AS ENUM ('registered_office', 'production_site', 'warehouse', 'service_point', 'other');

CREATE TYPE "public"."wm_article_status" AS ENUM ('draft', 'published', 'archived');

CREATE TYPE "public"."wm_billing_period" AS ENUM ('none', 'one_time', 'monthly', 'yearly', 'custom');

CREATE TYPE "public"."wm_collaboration_status" AS ENUM ('unverified', 'pending_verification', 'verified', 'rejected');

CREATE TYPE "public"."wm_collaboration_verification_method" AS ENUM ('admin_manual', 'rfq_completed', 'transaction_completed', 'both_sides_confirmed', 'document_uploaded', 'platform_payment');

CREATE TYPE "public"."wm_employees_range" AS ENUM ('emp_1_9', 'emp_10_49', 'emp_50_249', 'emp_250_plus');

CREATE TYPE "public"."wm_lead_unlock_method" AS ENUM ('paid', 'plan_included', 'admin_manual', 'free_promo');

CREATE TYPE "public"."wm_moderation_status" AS ENUM ('pending', 'published', 'rejected', 'archived');

CREATE TYPE "public"."wm_offer_status_display" AS ENUM ('aktywna', 'zawieszona');

CREATE TYPE "public"."wm_payment_status" AS ENUM ('not_required', 'unpaid', 'pending', 'paid', 'failed', 'refunded', 'cancelled');

CREATE TYPE "public"."wm_price_type" AS ENUM ('na_zapytanie', 'od_x_pln', 'ryczalt');

CREATE TYPE "public"."wm_product_type" AS ENUM ('subscription', 'offer_boost', 'lead_unlock', 'company_verification', 'banner_ad', 'other');

CREATE TYPE "public"."wm_promotion_status" AS ENUM ('pending', 'active', 'expired', 'cancelled');

CREATE TYPE "public"."wm_registry_provider" AS ENUM ('gus_regon', 'ceidg', 'krs', 'rejestr_io', 'manual', 'other');

CREATE TYPE "public"."wm_rfq_status" AS ENUM ('new', 'viewed', 'responded', 'completed', 'cancelled', 'spam');

CREATE TYPE "public"."wm_subscription_status" AS ENUM ('trialing', 'active', 'past_due', 'cancelled', 'expired');

CREATE TYPE "public"."wm_user_role" AS ENUM ('buyer', 'vendor', 'admin');

CREATE TYPE "public"."wm_verification_status" AS ENUM ('not_verified', 'pending', 'verified', 'rejected', 'expired');

CREATE TYPE "public"."wm_wojewodztwo" AS ENUM ('dolnoslaskie', 'kujawsko_pomorskie', 'lubelskie', 'lubuskie', 'lodzkie', 'malopolskie', 'mazowieckie', 'opolskie', 'podkarpackie', 'podlaskie', 'pomorskie', 'slaskie', 'swietokrzyskie', 'warminsko_mazurskie', 'wielkopolskie', 'zachodniopomorskie');

CREATE TABLE "public"."ad_campaigns" (
  "id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "branza_id" uuid,
  "product_id" uuid,
  "title" text NOT NULL,
  "description" text,
  "image_url" text,
  "target_url" text,
  "status" wm_ad_status NOT NULL,
  "starts_at" timestamp with time zone,
  "ends_at" timestamp with time zone,
  "price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "payment_status" wm_payment_status NOT NULL,
  "billing_provider" text,
  "billing_provider_payment_id" text,
  "impressions_count" integer NOT NULL,
  "clicks_count" integer NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."auth_profile_errors" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "public"."auth_profile_errors_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "user_id" uuid,
  "email" text,
  "error_message" text,
  "error_detail" text,
  "error_hint" text,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."billing_events" (
  "id" uuid NOT NULL,
  "event_source" text NOT NULL,
  "event_type" text NOT NULL,
  "provider_event_id" text,
  "related_payment_id" uuid,
  "payload" jsonb NOT NULL,
  "processed" boolean NOT NULL,
  "processed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."blog_articles" (
  "id" uuid NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "excerpt" text,
  "content" text,
  "category" text,
  "author_name" text,
  "featured_image_url" text,
  "tags" text[] NOT NULL,
  "status" wm_article_status NOT NULL,
  "seo_title" text,
  "seo_description" text,
  "views_count" integer NOT NULL,
  "published_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."blog_posts" (
  "id" uuid NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "excerpt" text,
  "content" text NOT NULL,
  "category" text,
  "status" text NOT NULL,
  "author_name" text,
  "meta_title" text,
  "meta_description" text,
  "published_at" timestamp with time zone,
  "created_by" uuid,
  "updated_by" uuid,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "featured_image_path" text,
  "featured_image_alt" text,
  "tags" text[] NOT NULL
);

CREATE TABLE "public"."branza_certyfikaty" (
  "branza_id" uuid NOT NULL,
  "certyfikat_id" uuid NOT NULL,
  "is_required" boolean NOT NULL,
  "display_order" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."branza_podkategorie" (
  "id" uuid NOT NULL,
  "branza_id" uuid NOT NULL,
  "name_pl" text NOT NULL,
  "slug" text NOT NULL,
  "display_order" integer NOT NULL,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."branza_technologie" (
  "id" uuid NOT NULL,
  "branza_id" uuid NOT NULL,
  "name_pl" text NOT NULL,
  "slug" text NOT NULL,
  "display_order" integer NOT NULL,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."branze" (
  "id" uuid NOT NULL,
  "code" text NOT NULL,
  "name_pl" text NOT NULL,
  "slug" text NOT NULL,
  "icon_key" text,
  "emoji" text,
  "parent_category" text,
  "description_short" text,
  "description_long" text,
  "default_unit_measure" text,
  "display_order" integer NOT NULL,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."capacity_request_interests" (
  "id" uuid NOT NULL,
  "capacity_request_id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "message" text,
  "status" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."capacity_requests" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "branch" text NOT NULL,
  "service_type" text NOT NULL,
  "location" text,
  "preferred_region" text,
  "quantity" numeric,
  "unit" text,
  "deadline" date NOT NULL,
  "budget_type" text NOT NULL,
  "budget_min" numeric,
  "budget_max" numeric,
  "description" text NOT NULL,
  "technical_documentation_available" boolean NOT NULL,
  "status" text NOT NULL,
  "contact_visibility" text NOT NULL,
  "is_featured" boolean NOT NULL,
  "views_count" integer NOT NULL,
  "interest_count" integer NOT NULL,
  "admin_note" text,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "rejection_reason" text
);

CREATE TABLE "public"."certyfikaty" (
  "id" uuid NOT NULL,
  "code" text NOT NULL,
  "name_pl" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."companies" (
  "id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "nip" text,
  "name" text NOT NULL,
  "description" text,
  "industry" text,
  "location_voivodeship" text,
  "location_city" text,
  "is_verified" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "service_types" text[] NOT NULL,
  "industries" text[] NOT NULL,
  "website_url" text,
  "presentation_path" text,
  "presentation_file_name" text,
  "presentation_mime_type" text,
  "presentation_size_bytes" bigint,
  "presentation_uploaded_at" timestamp with time zone,
  "slug" text,
  "plan" text NOT NULL,
  "regon" text,
  "location_postal_code" text,
  "location_street" text,
  "location_full_address" text,
  "krs" text,
  "legal_form" text,
  "business_status" text,
  "primary_pkd" text,
  "pkd_codes" jsonb,
  "custom_active_pending_offer_limit" integer,
  "country_code" text NOT NULL,
  "tax_id" text,
  "registration_number" text,
  "registered_address" text,
  "verification_method" text NOT NULL
);

CREATE TABLE "public"."company_certificates" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "name" text NOT NULL,
  "issuer" text,
  "certificate_number" text,
  "issued_at" date,
  "expires_at" date,
  "visibility" text NOT NULL,
  "verification_status" text NOT NULL,
  "file_bucket" text,
  "file_path" text,
  "file_name" text,
  "mime_type" text,
  "size_bytes" bigint,
  "verified_by" uuid,
  "verified_at" timestamp with time zone,
  "admin_note" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_contact_messages" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "company_name_snapshot" text NOT NULL,
  "message_type" text NOT NULL,
  "created_by_user_id" uuid,
  "sender_name" text,
  "sender_company_name" text,
  "sender_email" text,
  "sender_phone" text,
  "subject" text NOT NULL,
  "message" text NOT NULL,
  "source_locale" text NOT NULL,
  "admin_template_key" text,
  "delivery_status" text NOT NULL,
  "provider_message_id" text,
  "failure_code" text,
  "request_fingerprint" text,
  "sent_at" timestamp with time zone,
  "failed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_contact_settings" (
  "company_id" uuid NOT NULL,
  "contact_email" text,
  "contact_phone" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_entitlement_changes" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "changed_by" uuid NOT NULL,
  "admin_email" text,
  "field_name" text NOT NULL,
  "old_value" text,
  "new_value" text,
  "reason" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_plan_changes" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "changed_by" uuid NOT NULL,
  "admin_email" text,
  "old_plan" text,
  "new_plan" text NOT NULL,
  "reason" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_project_images" (
  "id" uuid NOT NULL,
  "project_id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "created_by" uuid,
  "storage_path" text NOT NULL,
  "display_order" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."company_projects" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "created_by" uuid,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "technology" text[] NOT NULL,
  "industry" text[] NOT NULL,
  "description" text NOT NULL,
  "nda_confirmation" boolean NOT NULL,
  "status" text NOT NULL,
  "published_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "moderated_by" uuid,
  "moderated_at" timestamp with time zone,
  "rejected_at" timestamp with time zone,
  "archived_at" timestamp with time zone,
  "admin_notes" text
);

CREATE TABLE "public"."company_verification_reviews" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "is_verified" boolean NOT NULL,
  "verification_note" text,
  "verified_by" uuid NOT NULL,
  "verified_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."contact_messages" (
  "id" uuid NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "company_name" text,
  "phone" text,
  "topic" text,
  "message" text NOT NULL,
  "source" text,
  "status" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "read_at" timestamp with time zone,
  "handled_at" timestamp with time zone
);

CREATE TABLE "public"."firma_adresy" (
  "id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "address_type" wm_address_type NOT NULL,
  "name" text,
  "street_address" text,
  "building_number" text,
  "unit_number" text,
  "postal_code" text,
  "city" text NOT NULL,
  "province" wm_wojewodztwo NOT NULL,
  "country" text NOT NULL,
  "latitude" numeric(9,6),
  "longitude" numeric(9,6),
  "is_primary" boolean NOT NULL,
  "is_public" boolean NOT NULL,
  "notes" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firma_branze" (
  "firma_id" uuid NOT NULL,
  "branza_id" uuid NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firma_opinie" (
  "id" uuid NOT NULL,
  "reviewed_firma_id" uuid NOT NULL,
  "reviewer_user_id" uuid NOT NULL,
  "reviewer_firma_id" uuid,
  "related_oferta_id" uuid,
  "related_rfq_id" uuid,
  "rating" smallint NOT NULL,
  "title" text,
  "comment" text NOT NULL,
  "cooperation_date" date,
  "moderation_status" wm_moderation_status NOT NULL,
  "published_at" timestamp with time zone,
  "admin_note" text,
  "verified_collaboration" boolean NOT NULL,
  "collaboration_status" wm_collaboration_status NOT NULL,
  "collaboration_verification_method" wm_collaboration_verification_method,
  "collaboration_verified_at" timestamp with time zone,
  "collaboration_verified_by" uuid,
  "collaboration_reference_type" text,
  "collaboration_reference_id" uuid,
  "collaboration_evidence_note" text,
  "collaboration_evidence_data" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firma_subscriptions" (
  "id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "plan_id" uuid NOT NULL,
  "status" wm_subscription_status NOT NULL,
  "starts_at" timestamp with time zone NOT NULL,
  "valid_until" timestamp with time zone,
  "cancelled_at" timestamp with time zone,
  "billing_provider" text,
  "billing_provider_customer_id" text,
  "billing_provider_subscription_id" text,
  "admin_note" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firma_verification_requests" (
  "id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "verification_type" text NOT NULL,
  "status" wm_verification_status NOT NULL,
  "payment_status" wm_payment_status NOT NULL,
  "price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "requested_by" uuid NOT NULL,
  "requested_at" timestamp with time zone NOT NULL,
  "reviewed_by" uuid,
  "reviewed_at" timestamp with time zone,
  "billing_provider" text,
  "billing_provider_payment_id" text,
  "admin_note" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firma_weryfikacje" (
  "id" uuid NOT NULL,
  "firma_id" uuid,
  "nip" text NOT NULL,
  "regon" text,
  "krs" text,
  "provider" wm_registry_provider NOT NULL,
  "result_status" text NOT NULL,
  "returned_company_name" text,
  "returned_city" text,
  "returned_province" text,
  "returned_address" text,
  "raw_response" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."firmy" (
  "id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "nazwa" text NOT NULL,
  "slug" text NOT NULL,
  "nip" text NOT NULL,
  "regon" text,
  "krs" text,
  "legal_form" text,
  "city" text NOT NULL,
  "province" wm_wojewodztwo NOT NULL,
  "logo_url" text,
  "cover_url" text,
  "description" text,
  "search_vector" tsvector,
  "website_url" text,
  "founded_year" integer,
  "employees" wm_employees_range,
  "current_plan_code" text NOT NULL,
  "subscription_valid_until" timestamp with time zone,
  "verification_status" wm_verification_status NOT NULL,
  "is_verified" boolean NOT NULL,
  "verified_at" timestamp with time zone,
  "verified_by" uuid,
  "registry_source" wm_registry_provider,
  "registry_status" text,
  "registry_last_checked_at" timestamp with time zone,
  "registry_raw_data" jsonb NOT NULL,
  "rating_avg" numeric(3,2) NOT NULL,
  "reviews_count" integer NOT NULL,
  "profile_completed" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."inquiries" (
  "id" uuid NOT NULL,
  "offer_id" uuid,
  "sender_id" uuid,
  "subject" text,
  "message" text NOT NULL,
  "quantity" text,
  "deadline" date,
  "status" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "company_id" uuid,
  "buyer_name" text,
  "buyer_company" text,
  "buyer_email" text,
  "buyer_phone" text,
  "branch" text,
  "service_type" text,
  "quantity_scope" text,
  "expected_deadline" text,
  "budget" text,
  "source" text NOT NULL,
  "recipient_read_at" timestamp with time zone,
  "lead_status" text NOT NULL
);

CREATE TABLE "public"."inquiry_attachments" (
  "id" uuid NOT NULL,
  "inquiry_id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "offer_id" uuid,
  "storage_bucket" text NOT NULL,
  "storage_path" text NOT NULL,
  "original_file_name" text NOT NULL,
  "mime_type" text,
  "size_bytes" bigint NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."lead_unlocks" (
  "id" uuid NOT NULL,
  "rfq_id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "product_id" uuid,
  "unlocked_by_user_id" uuid,
  "unlock_method" wm_lead_unlock_method NOT NULL,
  "price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "payment_status" wm_payment_status NOT NULL,
  "billing_provider" text,
  "billing_provider_payment_id" text,
  "unlocked_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."monetization_products" (
  "id" uuid NOT NULL,
  "code" text NOT NULL,
  "product_type" wm_product_type NOT NULL,
  "name_pl" text NOT NULL,
  "description_pl" text,
  "price_amount" numeric(12,2),
  "min_price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "billing_period" wm_billing_period NOT NULL,
  "duration_days" integer,
  "display_price_label" text,
  "is_custom_pricing" boolean NOT NULL,
  "metadata" jsonb NOT NULL,
  "display_order" integer NOT NULL,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."newsletter_subscribers" (
  "id" uuid NOT NULL,
  "email" text NOT NULL,
  "source" text,
  "consent_marketing" boolean NOT NULL,
  "confirmed_at" timestamp with time zone,
  "unsubscribed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."oferta_certyfikaty" (
  "oferta_id" uuid NOT NULL,
  "certyfikat_id" uuid NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."oferta_podkategorie" (
  "oferta_id" uuid NOT NULL,
  "podkategoria_id" uuid NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."oferta_promotions" (
  "id" uuid NOT NULL,
  "oferta_id" uuid NOT NULL,
  "product_id" uuid,
  "status" wm_promotion_status NOT NULL,
  "starts_at" timestamp with time zone NOT NULL,
  "ends_at" timestamp with time zone NOT NULL,
  "price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "payment_status" wm_payment_status NOT NULL,
  "billing_provider" text,
  "billing_provider_payment_id" text,
  "created_by" uuid,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."oferty" (
  "id" uuid NOT NULL,
  "firma_id" uuid NOT NULL,
  "branza_id" uuid NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "city" text NOT NULL,
  "province" wm_wojewodztwo NOT NULL,
  "location_note" text,
  "capacity_value" numeric(14,2) NOT NULL,
  "capacity_unit" text NOT NULL,
  "min_order" text,
  "lead_time" text,
  "equipment" text[] NOT NULL,
  "custom_certifications" text[] NOT NULL,
  "valid_until" date NOT NULL,
  "price_type" wm_price_type NOT NULL,
  "price_value" numeric(14,2),
  "description" text NOT NULL,
  "search_vector" tsvector,
  "gallery_urls" jsonb NOT NULL,
  "video_url" text,
  "status_display" wm_offer_status_display NOT NULL,
  "moderation_status" wm_moderation_status NOT NULL,
  "verified" boolean NOT NULL,
  "is_featured" boolean NOT NULL,
  "featured_until" timestamp with time zone,
  "views_count" integer NOT NULL,
  "inquiries_count" integer NOT NULL,
  "published_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."offer_images" (
  "id" uuid NOT NULL,
  "offer_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "path" text NOT NULL,
  "alt" text,
  "sort_order" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."offers" (
  "id" uuid NOT NULL,
  "company_id" uuid NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "branch" text NOT NULL,
  "service_type" text NOT NULL,
  "description" text,
  "power_available" text,
  "min_order" text,
  "lead_time" text,
  "status" offer_status NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "is_featured" boolean NOT NULL,
  "featured_until" timestamp with time zone,
  "featured_priority" integer NOT NULL
);

CREATE TABLE "public"."payment_transactions" (
  "id" uuid NOT NULL,
  "firma_id" uuid,
  "user_id" uuid,
  "product_id" uuid,
  "target_type" text,
  "target_id" uuid,
  "amount" numeric(12,2) NOT NULL,
  "currency" text NOT NULL,
  "status" wm_payment_status NOT NULL,
  "billing_provider" text,
  "billing_provider_payment_id" text,
  "billing_provider_checkout_id" text,
  "metadata" jsonb NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."plan_config" (
  "plan_key" text NOT NULL,
  "max_active_pending_offers" integer,
  "can_feature_offers" boolean NOT NULL,
  "monthly_bumps_limit" integer NOT NULL,
  "moderation_priority" integer NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."portal_events" (
  "id" uuid NOT NULL,
  "event_type" text NOT NULL,
  "user_id" uuid,
  "firma_id" uuid,
  "oferta_id" uuid,
  "metadata" jsonb NOT NULL,
  "ip_hash" text,
  "user_agent" text,
  "created_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."profiles" (
  "id" uuid NOT NULL,
  "email" text,
  "display_name" text,
  "phone" text,
  "role" user_role NOT NULL,
  "profile_completed" boolean NOT NULL,
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "full_name" text,
  "contact_email" text
);

CREATE TABLE "public"."rfq_contact_details" (
  "rfq_id" uuid NOT NULL,
  "contact_name" text NOT NULL,
  "contact_company_name" text,
  "contact_email" text NOT NULL,
  "contact_phone" text,
  "contact_note" text,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."rfq_inquiries" (
  "id" uuid NOT NULL,
  "oferta_id" uuid NOT NULL,
  "buyer_user_id" uuid NOT NULL,
  "buyer_firma_id" uuid,
  "subject" text NOT NULL,
  "message" text NOT NULL,
  "quantity" text,
  "deadline" date,
  "budget_amount" numeric(14,2),
  "budget_currency" text NOT NULL,
  "status" wm_rfq_status NOT NULL,
  "vendor_last_viewed_at" timestamp with time zone,
  "responded_at" timestamp with time zone,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE TABLE "public"."service_requests" (
  "id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "company_id" uuid,
  "industry" text NOT NULL,
  "proposed_service" text NOT NULL,
  "reason" text,
  "status" text NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL,
  "admin_handled_at" timestamp with time zone,
  "admin_handled_by" uuid,
  "admin_response_note" text
);

CREATE TABLE "public"."subscription_plans" (
  "id" uuid NOT NULL,
  "code" text NOT NULL,
  "name_pl" text NOT NULL,
  "subtitle_pl" text,
  "description_pl" text,
  "price_amount" numeric(12,2),
  "currency" text NOT NULL,
  "billing_period" wm_billing_period NOT NULL,
  "display_price_label" text,
  "is_custom_pricing" boolean NOT NULL,
  "max_active_offers" integer,
  "monthly_included_leads" integer,
  "website_visible" boolean NOT NULL,
  "analytics_enabled" boolean NOT NULL,
  "priority_visibility" boolean NOT NULL,
  "api_access" boolean NOT NULL,
  "verification_level" text,
  "support_level" text,
  "features" jsonb NOT NULL,
  "display_order" integer NOT NULL,
  "is_active" boolean NOT NULL,
  "created_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone NOT NULL
);

CREATE OR REPLACE FUNCTION public.admin_change_company_offer_limit(p_company_id uuid, p_custom_limit integer, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin_id uuid;
  v_admin_email text;
  v_reason text;
  v_old_limit integer;
begin
  -- Get current user ID
  v_admin_id := auth.uid();

  -- Ensure caller is admin
  if v_admin_id is null or not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  -- Validate custom limit
  if p_custom_limit is not null and p_custom_limit < 0 then
    raise exception 'INVALID_OFFER_LIMIT';
  end if;

  -- Validate reason
  v_reason := trim(coalesce(p_reason, ''));
  if length(v_reason) < 3 then
    raise exception 'ENTITLEMENT_CHANGE_REASON_REQUIRED';
  end if;

  -- Lock the company row
  select custom_active_pending_offer_limit into v_old_limit
  from public.companies
  where id = p_company_id
  for update;

  if not found then
    raise exception 'COMPANY_NOT_FOUND';
  end if;

  -- Check if limit is actually changing
  if v_old_limit is not distinct from p_custom_limit then
    raise exception 'OFFER_LIMIT_ALREADY_SET';
  end if;

  -- Get admin email
  select email into v_admin_email
  from auth.users
  where id = v_admin_id;

  -- Update limit
  update public.companies
  set custom_active_pending_offer_limit = p_custom_limit
  where id = p_company_id;

  -- Insert audit log
  insert into public.company_entitlement_changes (
    company_id,
    changed_by,
    admin_email,
    field_name,
    old_value,
    new_value,
    reason
  )
  values (
    p_company_id,
    v_admin_id,
    v_admin_email,
    'custom_active_pending_offer_limit',
    v_old_limit::text,
    p_custom_limit::text,
    v_reason
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_change_company_plan(p_company_id uuid, p_new_plan text, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_old_plan text;
  v_admin_email text;
  v_reason text;
  v_admin_id uuid;
begin
  -- Get current user ID
  v_admin_id := auth.uid();

  -- Ensure caller is admin
  if v_admin_id is null or not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  -- Validate new plan
  if p_new_plan not in ('free', 'pro', 'enterprise') then
    raise exception 'INVALID_PLAN';
  end if;

  -- Validate reason
  v_reason := trim(coalesce(p_reason, ''));
  if length(v_reason) < 3 then
    raise exception 'PLAN_CHANGE_REASON_REQUIRED';
  end if;

  -- Lock the company row to prevent concurrent modifications
  select plan into v_old_plan
  from public.companies
  where id = p_company_id
  for update;

  if not found then
    raise exception 'COMPANY_NOT_FOUND';
  end if;

  -- Check if plan is already set
  if coalesce(v_old_plan, 'free') = p_new_plan then
    raise exception 'PLAN_ALREADY_SET';
  end if;

  -- Get admin email using explicit variable
  select email into v_admin_email
  from auth.users
  where id = v_admin_id;

  -- Update plan
  update public.companies
  set plan = p_new_plan
  where id = p_company_id;

  -- Insert audit log
  insert into public.company_plan_changes (
    company_id,
    changed_by,
    admin_email,
    old_plan,
    new_plan,
    reason
  )
  values (
    p_company_id,
    v_admin_id,
    v_admin_email,
    v_old_plan,
    p_new_plan,
    v_reason
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_company_verification(p_company_id uuid, p_is_verified boolean, p_verification_note text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'auth'
AS $function$
begin
  if not public.is_admin() then
    raise exception 'Access denied: Admin only';
  end if;

  -- 1. Update company. Existing triggers (prevent_company_self_verification_trigger)
  -- allow updates to is_verified when public.is_admin() is true.
  update public.companies
  set is_verified = p_is_verified
  where id = p_company_id;

  if not found then
    raise exception 'Company not found or access denied';
  end if;

  -- 2. Insert review log
  insert into public.company_verification_reviews (
    company_id,
    is_verified,
    verification_note,
    verified_by,
    verified_at
  ) values (
    p_company_id,
    p_is_verified,
    p_verification_note,
    auth.uid(),
    now()
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.count_my_active_capacity_request_interests()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select count(*)::integer
  from public.capacity_request_interests cri
  join public.capacity_requests cr
    on cr.id = cri.capacity_request_id
  join public.companies c
    on c.id = cr.company_id
  where c.user_id = auth.uid()
    and cr.status = 'active'
    and cr.expires_at > now()
    and cri.status = 'new';
$function$;

CREATE OR REPLACE FUNCTION public.count_my_capacity_requests_by_status(p_company_id uuid)
 RETURNS TABLE(pending_count bigint, active_count bigint, rejected_count bigint, expired_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.is_admin() or public.user_owns_company(p_company_id)) then
    raise exception 'Not allowed to count capacity requests for this company.'
      using errcode = '42501';
  end if;

  return query
  select
    count(*) filter (where cr.status = 'pending') as pending_count,
    count(*) filter (where cr.status = 'active' and cr.expires_at > now()) as active_count,
    count(*) filter (where cr.status = 'rejected') as rejected_count,
    (
      count(*) filter (where cr.status = 'active' and cr.expires_at <= now())
      + count(*) filter (where cr.status = 'expired')
    ) as expired_count
  from public.capacity_requests cr
  where cr.company_id = p_company_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.count_my_recent_capacity_requests(p_company_id uuid, p_since timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.is_admin() or public.user_owns_company(p_company_id)) then
    raise exception 'Not allowed to count capacity requests for this company.'
      using errcode = '42501';
  end if;

  return (
    select count(*)::integer
    from public.capacity_requests cr
    where cr.company_id = p_company_id
      and cr.created_at >= p_since
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_free_plan_offer_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_company_plan text;
  v_active_pending_count integer;
  v_target_status public.offer_status;
  v_enters_counted_bucket boolean;
begin
  -- Technical bypass for admins and service-level operations
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  -- Determine if the offer is entering the counted bucket (pending/active)
  if tg_op = 'INSERT' then
    v_target_status := coalesce(new.status, 'pending'::public.offer_status);
    v_enters_counted_bucket := v_target_status in ('pending'::public.offer_status, 'active'::public.offer_status);
  elsif tg_op = 'UPDATE' then
    v_target_status := coalesce(new.status, old.status);
    v_enters_counted_bucket := v_target_status in ('pending'::public.offer_status, 'active'::public.offer_status) and (
      old.status not in ('pending'::public.offer_status, 'active'::public.offer_status)
      or old.company_id is distinct from new.company_id
    );
  else
    v_enters_counted_bucket := false;
  end if;

  -- If it's not entering the bucket, we don't need to enforce limits
  if not v_enters_counted_bucket then
    return new;
  end if;

  -- Get the company's current plan
  select plan into v_company_plan
  from public.companies
  where id = new.company_id;

  -- Enforce limits for 'free' plan
  if v_company_plan = 'free' then
    -- Count how many existing offers the company has in active or pending state
    select count(*) into v_active_pending_count
    from public.offers
    where company_id = new.company_id
      and status in ('pending'::public.offer_status, 'active'::public.offer_status)
      and id is distinct from new.id;

    if v_active_pending_count >= 1 then
      raise exception 'FREE_PLAN_OFFER_LIMIT_REACHED: Free plan allows only one pending or active offer per company.';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_plan_offer_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_company_plan text;
  v_custom_limit integer;
  v_plan_record public.plan_config%rowtype;
  v_active_pending_count integer;
  v_target_status public.offer_status;
  v_enters_counted_bucket boolean;
  v_effective_limit integer;
begin
  -- Technical bypass for service-level operations
  if auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  -- Determine if the offer is entering the counted bucket (pending/active)
  if tg_op = 'INSERT' then
    v_target_status := coalesce(new.status, 'pending'::public.offer_status);
    v_enters_counted_bucket := v_target_status in ('pending'::public.offer_status, 'active'::public.offer_status);
  elsif tg_op = 'UPDATE' then
    v_target_status := coalesce(new.status, old.status);
    v_enters_counted_bucket :=
      v_target_status in ('pending'::public.offer_status, 'active'::public.offer_status)
      and (
        coalesce(old.status in ('pending'::public.offer_status, 'active'::public.offer_status), false) = false
        or old.company_id is distinct from new.company_id
      );
  else
    v_enters_counted_bucket := false;
  end if;

  -- If it's not entering the bucket, we don't need to enforce limits
  if not v_enters_counted_bucket then
    return new;
  end if;

  -- Get the company's current plan and custom limit, lock the row
  select plan, custom_active_pending_offer_limit into v_company_plan, v_custom_limit
  from public.companies
  where id = new.company_id
  for update;

  if not found then
    raise exception 'COMPANY_NOT_FOUND: Company % was not found for offer plan enforcement.', new.company_id;
  end if;

  -- Get the plan config limits
  select * into v_plan_record
  from public.plan_config
  where plan_key = coalesce(v_company_plan, 'free');

  if not found then
    raise exception 'PLAN_CONFIG_MISSING: Missing configuration for plan %.', v_company_plan;
  end if;

  -- Determine effective limit
  if v_custom_limit is not null then
    v_effective_limit := v_custom_limit;
  else
    v_effective_limit := v_plan_record.max_active_pending_offers;
  end if;

  -- If the effective limit is null (enterprise default or custom null + enterprise), allow it
  if v_effective_limit is null then
    return new;
  end if;

  -- Count how many existing offers the company has in active or pending state
  select count(*) into v_active_pending_count
  from public.offers
  where company_id = new.company_id
    and status in ('pending'::public.offer_status, 'active'::public.offer_status)
    and id is distinct from new.id;

  if v_active_pending_count >= v_effective_limit then
    if coalesce(v_company_plan, 'free') = 'free' and v_custom_limit is null then
      raise exception 'FREE_PLAN_OFFER_LIMIT_REACHED: Free plan allows only % pending or active offer per company.', v_effective_limit;
    else
      raise exception 'PLAN_OFFER_LIMIT_REACHED: Your plan allows a maximum of % pending or active offers.', v_effective_limit;
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_capacity_request_interests_for_owner(p_capacity_request_id uuid)
 RETURNS TABLE(company_name text, company_slug text, city text, region text, branch text, is_verified boolean, interested_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (
    select 1
    from public.capacity_requests cr
    where cr.id = p_capacity_request_id
      and (
        public.is_admin()
        or public.user_owns_company(cr.company_id)
      )
  ) then
    raise exception 'Not allowed to read capacity request interests.'
      using errcode = '42501';
  end if;

  return query
  select
    c.name as company_name,
    case
      when c.is_verified is true and nullif(c.slug, '') is not null then c.slug
      else null
    end as company_slug,
    c.location_city as city,
    c.location_voivodeship as region,
    coalesce(nullif(c.industry, ''), c.industries[1]) as branch,
    c.is_verified,
    cri.created_at as interested_at
  from public.capacity_request_interests cri
  join public.companies c on c.id = cri.company_id
  where cri.capacity_request_id = p_capacity_request_id
    and cri.status = 'new'
  order by cri.created_at desc
  limit 50;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_current_plan_for_firma(p_firma_id uuid)
 RETURNS TABLE(plan_code text, max_active_offers integer, monthly_included_leads integer, website_visible boolean, analytics_enabled boolean, priority_visibility boolean, api_access boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with active_subscription as (
    select sp.*
    from public.firma_subscriptions fs
    join public.subscription_plans sp on sp.id = fs.plan_id
    where fs.firma_id = p_firma_id
      and fs.status in ('trialing', 'active')
      and (fs.valid_until is null or fs.valid_until >= now())
      and sp.is_active = true
    order by sp.display_order desc, fs.starts_at desc
    limit 1
  ), fallback_plan as (
    select sp.*
    from public.firmy f
    join public.subscription_plans sp on sp.code = f.current_plan_code
    where f.id = p_firma_id
    limit 1
  )
  select
    coalesce(a.code, fp.code),
    coalesce(a.max_active_offers, fp.max_active_offers),
    coalesce(a.monthly_included_leads, fp.monthly_included_leads),
    coalesce(a.website_visible, fp.website_visible),
    coalesce(a.analytics_enabled, fp.analytics_enabled),
    coalesce(a.priority_visibility, fp.priority_visibility),
    coalesce(a.api_access, fp.api_access)
  from fallback_plan fp
  left join active_subscription a on true;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_capacity_request_interests()
 RETURNS TABLE(interest_id uuid, capacity_request_id uuid, interested_at timestamp with time zone, interest_status text, request_title text, request_slug text, request_branch text, request_service_type text, request_location text, request_preferred_region text, request_status text, request_expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select 
    cri.id as interest_id,
    cri.capacity_request_id,
    cri.created_at as interested_at,
    cri.status as interest_status,
    cr.title as request_title,
    cr.slug as request_slug,
    cr.branch as request_branch,
    cr.service_type as request_service_type,
    cr.location as request_location,
    cr.preferred_region as request_preferred_region,
    cr.status as request_status,
    cr.expires_at as request_expires_at
  from public.capacity_request_interests cri
  join public.capacity_requests cr on cri.capacity_request_id = cr.id
  join public.companies c on cri.company_id = c.id
  where c.user_id = auth.uid()
  order by cri.created_at desc;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_capacity_requests(p_company_id uuid)
 RETURNS TABLE(id uuid, title text, slug text, branch text, service_type text, location text, preferred_region text, quantity numeric, unit text, deadline date, budget_type text, budget_min numeric, budget_max numeric, description text, technical_documentation_available boolean, status text, interest_count integer, rejection_reason text, expires_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.is_admin() or public.user_owns_company(p_company_id)) then
    raise exception 'Not allowed to read capacity requests for this company.'
      using errcode = '42501';
  end if;

  return query
  select
    cr.id,
    cr.title,
    cr.slug,
    cr.branch,
    cr.service_type,
    cr.location,
    cr.preferred_region,
    cr.quantity,
    cr.unit,
    cr.deadline,
    cr.budget_type,
    cr.budget_min,
    cr.budget_max,
    cr.description,
    cr.technical_documentation_available,
    cr.status,
    cr.interest_count,
    cr.rejection_reason,
    cr.expires_at,
    cr.created_at,
    cr.updated_at
  from public.capacity_requests cr
  where cr.company_id = p_company_id
  order by cr.created_at desc;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_firma_opinie_rating_recalc()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    perform public.recalculate_firma_rating(new.reviewed_firma_id);
    return new;
  elsif tg_op = 'UPDATE' then
    perform public.recalculate_firma_rating(new.reviewed_firma_id);
    if old.reviewed_firma_id is distinct from new.reviewed_firma_id then
      perform public.recalculate_firma_rating(old.reviewed_firma_id);
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    perform public.recalculate_firma_rating(old.reviewed_firma_id);
    return old;
  end if;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    'user'::public.user_role,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      split_part(new.email, '@', 1),
      ''
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_offer_promotion_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    perform public.refresh_offer_featured_state(new.oferta_id);
    return new;
  end if;

  if tg_op = 'DELETE' then
    perform public.refresh_offer_featured_state(old.oferta_id);
    return old;
  end if;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.increment_offer_inquiries(p_offer_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.oferty
  set inquiries_count = inquiries_count + 1
  where id = p_offer_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.increment_offer_views(p_offer_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.oferty
  set views_count = views_count + 1
  where id = p_offer_id
    and moderation_status = 'published'
    and status_display = 'aktywna'
    and valid_until >= current_date;
end;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select
    coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'user_role') = 'admin', false)
    or coalesce((auth.jwt() ->> 'role') = 'service_role', false)
    or current_user in ('postgres', 'supabase_admin', 'service_role');
$function$;

CREATE OR REPLACE FUNCTION public.prevent_capacity_request_self_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status = 'pending';
    new.contact_visibility = 'hidden';
    new.is_featured = false;
    new.views_count = 0;
    new.interest_count = 0;
    new.admin_note = null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if current_setting('wolnemoce.refreshing_capacity_request_interest_count', true) = 'true' then
      if old.company_id is not distinct from new.company_id
        and old.title is not distinct from new.title
        and old.slug is not distinct from new.slug
        and old.branch is not distinct from new.branch
        and old.service_type is not distinct from new.service_type
        and old.location is not distinct from new.location
        and old.preferred_region is not distinct from new.preferred_region
        and old.quantity is not distinct from new.quantity
        and old.unit is not distinct from new.unit
        and old.deadline is not distinct from new.deadline
        and old.budget_type is not distinct from new.budget_type
        and old.budget_min is not distinct from new.budget_min
        and old.budget_max is not distinct from new.budget_max
        and old.description is not distinct from new.description
        and old.technical_documentation_available is not distinct from new.technical_documentation_available
        and old.status is not distinct from new.status
        and old.contact_visibility is not distinct from new.contact_visibility
        and old.is_featured is not distinct from new.is_featured
        and old.views_count is not distinct from new.views_count
        and old.admin_note is not distinct from new.admin_note
        and old.created_at is not distinct from new.created_at
        and old.expires_at is not distinct from new.expires_at
      then
        return new;
      end if;

      raise exception 'Only interest_count refresh is allowed in this technical context.';
    end if;

    if old.company_id is distinct from new.company_id
      or old.slug is distinct from new.slug
      or old.created_at is distinct from new.created_at
      or old.views_count is distinct from new.views_count
      or old.interest_count is distinct from new.interest_count
      or old.admin_note is distinct from new.admin_note
    then
      raise exception 'Capacity request ownership, counters and moderation fields cannot be changed by owner.';
    end if;

    if new.contact_visibility <> 'hidden' then
      raise exception 'Capacity request contact visibility must remain hidden.';
    end if;

    if old.is_featured is distinct from new.is_featured then
      raise exception 'Only admin can feature capacity requests.';
    end if;

    if old.status = 'active' then
      if new.status = 'archived'
        and old.title is not distinct from new.title
        and old.branch is not distinct from new.branch
        and old.service_type is not distinct from new.service_type
        and old.location is not distinct from new.location
        and old.preferred_region is not distinct from new.preferred_region
        and old.quantity is not distinct from new.quantity
        and old.unit is not distinct from new.unit
        and old.deadline is not distinct from new.deadline
        and old.budget_type is not distinct from new.budget_type
        and old.budget_min is not distinct from new.budget_min
        and old.budget_max is not distinct from new.budget_max
        and old.description is not distinct from new.description
        and old.technical_documentation_available is not distinct from new.technical_documentation_available
      then
        return new;
      end if;

      raise exception 'Active capacity requests can only be archived by owner.';
    end if;

    if old.status not in ('draft', 'pending') then
      raise exception 'Only draft or pending capacity requests can be edited by owner.';
    end if;

    if new.status not in ('draft', 'pending', 'archived') then
      raise exception 'Only admin can publish or reject capacity requests.';
    end if;

    new.contact_visibility = 'hidden';
    new.is_featured = old.is_featured;
    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_company_certificates_visibility_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if (old.file_path is not null or old.file_bucket is not null) and new.visibility is distinct from old.visibility then
    raise exception 'CERTIFICATE_VISIBILITY_CHANGE_REQUIRES_REUPLOAD';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_company_project_images_self_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_old_project_id uuid;
  v_new_project_id uuid;
  v_company_id uuid;
begin
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return null;
  end if;

  if tg_op = 'DELETE' then
    v_old_project_id := old.project_id;
  elsif tg_op = 'INSERT' then
    v_new_project_id := new.project_id;
  elsif tg_op = 'UPDATE' then
    if old.project_id is distinct from new.project_id
      or old.company_id is distinct from new.company_id
      or old.storage_path is distinct from new.storage_path
      or old.display_order is distinct from new.display_order
    then
      v_old_project_id := old.project_id;
      v_new_project_id := new.project_id;
    else
      return null;
    end if;
  end if;

  if v_old_project_id is not null then
    select company_id
    into v_company_id
    from public.company_projects
    where id = v_old_project_id;

    if v_company_id is not null and not public.user_owns_company(v_company_id) then
      raise exception 'Unauthorized attempt to modify company project images.';
    end if;

    update public.company_projects
    set
      status = 'pending',
      published_at = null,
      rejected_at = null,
      moderated_at = null,
      moderated_by = null
    where id = v_old_project_id
      and status in ('published', 'rejected');
  end if;

  if v_new_project_id is not null and v_new_project_id is distinct from v_old_project_id then
    select company_id
    into v_company_id
    from public.company_projects
    where id = v_new_project_id;

    if v_company_id is not null and not public.user_owns_company(v_company_id) then
      raise exception 'Unauthorized attempt to modify company project images.';
    end if;

    update public.company_projects
    set
      status = 'pending',
      published_at = null,
      rejected_at = null,
      moderated_at = null,
      moderated_by = null
    where id = v_new_project_id
      and status in ('published', 'rejected');
  end if;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_company_project_self_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_public_fields_changed boolean;
  v_is_admin boolean;
  v_is_technical_role boolean;
begin
  v_is_admin := public.is_admin();
  v_is_technical_role := auth.role() = 'service_role' or session_user = 'postgres';

  if tg_op = 'INSERT' then
    new.status := coalesce(new.status, 'draft');

    if v_is_admin or v_is_technical_role then
      if new.status = 'published' then
        new.published_at := coalesce(new.published_at, now());
        new.moderated_at := coalesce(new.moderated_at, now());
        new.moderated_by := coalesce(new.moderated_by, auth.uid());
        new.rejected_at := null;
        new.archived_at := null;
      elsif new.status = 'rejected' then
        new.rejected_at := coalesce(new.rejected_at, now());
        new.moderated_at := coalesce(new.moderated_at, now());
        new.moderated_by := coalesce(new.moderated_by, auth.uid());
        new.published_at := null;
        new.archived_at := null;
      elsif new.status = 'archived' then
        new.archived_at := coalesce(new.archived_at, now());
      end if;

      return new;
    end if;

    if new.status not in ('draft', 'pending') then
      raise exception 'Only admin can publish, reject or archive company projects.';
    end if;

    new.created_by := auth.uid();
    new.published_at := null;
    new.moderated_by := null;
    new.moderated_at := null;
    new.rejected_at := null;
    new.archived_at := null;
    new.admin_notes := null;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if v_is_admin or v_is_technical_role then
      if old.status is distinct from new.status then
        if new.status = 'published' then
          new.published_at := coalesce(new.published_at, now());
          new.moderated_at := coalesce(new.moderated_at, now());
          new.moderated_by := coalesce(new.moderated_by, auth.uid());
          new.rejected_at := null;
          new.archived_at := null;
        elsif new.status = 'rejected' then
          new.rejected_at := coalesce(new.rejected_at, now());
          new.moderated_at := coalesce(new.moderated_at, now());
          new.moderated_by := coalesce(new.moderated_by, auth.uid());
          new.published_at := null;
          new.archived_at := null;
        elsif new.status = 'archived' then
          new.archived_at := coalesce(new.archived_at, now());
        end if;
      end if;

      return new;
    end if;

    if old.company_id is distinct from new.company_id then
      raise exception 'PROJECT_COMPANY_CHANGE_NOT_ALLOWED';
    end if;

    if old.status = 'archived' and new.status is distinct from 'archived' then
      raise exception 'Only admin can unarchive company projects.';
    end if;

    if old.status is distinct from new.status
      and new.status not in ('draft', 'pending', 'archived')
    then
      raise exception 'Only admin can publish or reject company projects.';
    end if;

    v_public_fields_changed :=
      old.title is distinct from new.title
      or old.slug is distinct from new.slug
      or old.technology is distinct from new.technology
      or old.industry is distinct from new.industry
      or old.description is distinct from new.description
      or old.nda_confirmation is distinct from new.nda_confirmation;

    if old.status in ('published', 'rejected') and v_public_fields_changed then
      new.status := 'pending';
      new.published_at := null;
      new.rejected_at := null;
      new.moderated_at := null;
      new.moderated_by := null;
    elsif old.status in ('published', 'rejected')
      and old.status is distinct from new.status
      and new.status = 'pending'
    then
      new.published_at := null;
      new.rejected_at := null;
      new.moderated_at := null;
      new.moderated_by := null;
    else
      new.published_at := old.published_at;
      new.rejected_at := old.rejected_at;
      new.moderated_at := old.moderated_at;
      new.moderated_by := old.moderated_by;
    end if;

    if old.status is distinct from new.status and new.status = 'archived' then
      new.archived_at := now();
    else
      new.archived_at := old.archived_at;
    end if;

    new.created_by := old.created_by;
    new.admin_notes := old.admin_notes;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_company_self_verification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- Technical bypass for admins and service-level operations
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Non-admins cannot insert verified companies
    new.is_verified = false;
    
    -- Non-admins cannot set their own plan to anything other than free
    if new.plan is distinct from 'free' then
      new.plan = 'free';
    end if;

    -- Non-admins cannot set verification method; force it to 'manual'
    new.verification_method = 'manual';
    
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Prevent self-verification
    if old.is_verified = false and new.is_verified = true then
      raise exception 'Only administrators can verify a company.';
    end if;

    -- Prevent plan change by non-admins
    if old.plan is distinct from new.plan then
      raise exception 'COMPANY_PLAN_CHANGE_FORBIDDEN: Only admin can change company plan.';
    end if;

    -- Prevent verification_method change by non-admins (silently restore old value)
    if old.verification_method is distinct from new.verification_method then
      new.verification_method = old.verification_method;
    end if;

    -- If the company is verified, check if critical fields were changed
    if old.is_verified = true then
      if old.name is distinct from new.name
         or old.slug is distinct from new.slug
         or old.nip is distinct from new.nip
         or old.description is distinct from new.description
         or old.industry is distinct from new.industry
         or old.industries is distinct from new.industries
         or old.service_types is distinct from new.service_types
         or old.location_voivodeship is distinct from new.location_voivodeship
         or old.location_city is distinct from new.location_city
         or old.website_url is distinct from new.website_url
         or old.country_code is distinct from new.country_code
         or old.tax_id is distinct from new.tax_id
         or old.registration_number is distinct from new.registration_number
         or old.registered_address is distinct from new.registered_address
         or old.verification_method is distinct from new.verification_method
      then
        new.is_verified = false;
      end if;
    end if;
    
    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_offer_images_self_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_offer_id uuid;
  v_company_id uuid;
begin
  -- Technical bypass for admins and service-level operations
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return null;
  end if;

  if tg_op = 'DELETE' then
    v_offer_id := old.offer_id;
  elsif tg_op = 'INSERT' then
    v_offer_id := new.offer_id;
  elsif tg_op = 'UPDATE' then
    if old.path is distinct from new.path
       or old.alt is distinct from new.alt
       or old.sort_order is distinct from new.sort_order
       or old.offer_id is distinct from new.offer_id
    then
      v_offer_id := old.offer_id;
    else
      return null;
    end if;
  end if;

  -- Verify owner before making changes to the offer status to prevent unauthorized spoofing
  select company_id into v_company_id
  from public.offers
  where id = v_offer_id;

  if v_company_id is not null and not public.user_owns_company(v_company_id) then
    raise exception 'Unauthorized attempt to modify offer images for an offer you do not own.';
  end if;

  update public.offers
  set status = 'pending'::public.offer_status
  where id = v_offer_id
    and status = 'active'::public.offer_status;

  -- Handle edge case where the UPDATE moved the image to a different offer
  if tg_op = 'UPDATE' and old.offer_id is distinct from new.offer_id then
    v_offer_id := new.offer_id;

    select company_id into v_company_id
    from public.offers
    where id = v_offer_id;

    if v_company_id is not null and not public.user_owns_company(v_company_id) then
      raise exception 'Unauthorized attempt to modify offer images for an offer you do not own.';
    end if;

    update public.offers
    set status = 'pending'::public.offer_status
    where id = v_offer_id
      and status = 'active'::public.offer_status;
  end if;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_offer_status_self_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- Authenticated admins and service-level operations may set moderation and featuring fields.
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Vendors may create draft or pending offers. They cannot self-publish,
    -- self-reject, self-archive or self-feature.
    new.status = coalesce(new.status, 'pending'::public.offer_status);

    if new.status not in ('draft'::public.offer_status, 'pending'::public.offer_status) then
      new.status = 'pending'::public.offer_status;
    end if;

    new.is_featured = false;
    new.featured_until = null;
    new.featured_priority = 0;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- If vendor explicitly tries to change status to active/rejected/archived:
    if old.status is distinct from new.status then
      if new.status not in ('draft'::public.offer_status, 'pending'::public.offer_status) then
        raise exception 'Only admin can publish, reject or archive offers.';
      end if;
    else
      -- If the status remains 'active', check if public content was modified:
      if old.status = 'active'::public.offer_status then
        if old.title is distinct from new.title
           or old.description is distinct from new.description
           or old.branch is distinct from new.branch
           or old.service_type is distinct from new.service_type
           or old.power_available is distinct from new.power_available
           or old.min_order is distinct from new.min_order
           or old.lead_time is distinct from new.lead_time
        then
          new.status = 'pending'::public.offer_status;
        end if;
      end if;
    end if;

    -- Owner UPDATE policy intentionally lets vendors edit their own offer
    -- content. These admin-only fields are restored to old values for
    -- non-admin updates to prevent self-upgrade by crafted API payloads.
    new.is_featured = old.is_featured;
    new.featured_until = old.featured_until;
    new.featured_priority = old.featured_priority;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- SQL Editor / service-level operations may set admin role.
  -- Authenticated non-admin users cannot self-promote.
  if old.role is distinct from new.role
    and auth.uid() is not null
    and not public.is_admin()
  then
    raise exception 'Only admin can change user role.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_company_certificates_admin_fields()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return new;
  end if;

  if TG_OP = 'INSERT' then
    new.verification_status := 'declared';
    new.verified_by := null;
    new.verified_at := null;
    new.admin_note := null;
  elsif TG_OP = 'UPDATE' then
    new.verification_status := old.verification_status;
    new.verified_by := old.verified_by;
    new.verified_at := old.verified_at;
    new.admin_note := old.admin_note;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_firma_opinie_admin_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.reviewer_user_id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własną opinię.';
    end if;

    if new.reviewer_firma_id is not null and not exists (
      select 1 from public.firmy f
      where f.id = new.reviewer_firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Firma wystawiająca opinię musi należeć do bieżącego użytkownika.';
    end if;

    if new.reviewer_firma_id is not null and new.reviewer_firma_id = new.reviewed_firma_id then
      raise exception 'Nie możesz wystawić opinii własnej firmie.';
    end if;

    new.moderation_status := 'pending';
    new.published_at := null;
    new.admin_note := null;
    new.verified_collaboration := false;
    new.collaboration_status := 'unverified';
    new.collaboration_verification_method := null;
    new.collaboration_verified_at := null;
    new.collaboration_verified_by := null;
    new.collaboration_reference_type := null;
    new.collaboration_reference_id := null;
    new.collaboration_evidence_note := null;
    new.collaboration_evidence_data := '{}'::jsonb;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.reviewer_user_id is distinct from old.reviewer_user_id
      or new.reviewed_firma_id is distinct from old.reviewed_firma_id
      or new.reviewer_firma_id is distinct from old.reviewer_firma_id then
      raise exception 'Zmiana pól własności opinii jest niedozwolona.';
    end if;

    if new.moderation_status is distinct from old.moderation_status
      or new.published_at is distinct from old.published_at
      or new.admin_note is distinct from old.admin_note then
      raise exception 'Tylko administrator może zmienić pola moderacji opinii.';
    end if;

    if new.verified_collaboration is distinct from old.verified_collaboration
      or new.collaboration_status is distinct from old.collaboration_status
      or new.collaboration_verification_method is distinct from old.collaboration_verification_method
      or new.collaboration_verified_at is distinct from old.collaboration_verified_at
      or new.collaboration_verified_by is distinct from old.collaboration_verified_by
      or new.collaboration_reference_type is distinct from old.collaboration_reference_type
      or new.collaboration_reference_id is distinct from old.collaboration_reference_id
      or new.collaboration_evidence_note is distinct from old.collaboration_evidence_note
      or new.collaboration_evidence_data is distinct from old.collaboration_evidence_data then
      raise exception 'Tylko administrator może zmienić pola potwierdzenia współpracy.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_firma_verification_requests_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.requested_by is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny wniosek o weryfikację.';
    end if;

    if not exists (
      select 1 from public.firmy f
      where f.id = new.firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Wniosek o weryfikację musi dotyczyć Twojej firmy.';
    end if;

    new.status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.admin_note := null;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    raise exception 'Tylko administrator może aktualizować wnioski o weryfikację.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_firmy_admin_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny profil firmy.';
    end if;

    new.current_plan_code := 'vendor_free';
    new.subscription_valid_until := null;
    new.verification_status := 'not_verified';
    new.is_verified := false;
    new.verified_at := null;
    new.verified_by := null;
    new.rating_avg := 0;
    new.reviews_count := 0;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      raise exception 'Zmiana właściciela firmy jest niedozwolona.';
    end if;

    if new.current_plan_code is distinct from old.current_plan_code then
      raise exception 'Tylko administrator może zmienić plan firmy.';
    end if;

    if new.subscription_valid_until is distinct from old.subscription_valid_until then
      raise exception 'Tylko administrator może zmienić ważność subskrypcji.';
    end if;

    if new.verification_status is distinct from old.verification_status
      or new.is_verified is distinct from old.is_verified
      or new.verified_at is distinct from old.verified_at
      or new.verified_by is distinct from old.verified_by then
      raise exception 'Tylko administrator może zmienić status weryfikacji firmy.';
    end if;

    if new.registry_source is distinct from old.registry_source
      or new.registry_status is distinct from old.registry_status
      or new.registry_last_checked_at is distinct from old.registry_last_checked_at
      or new.registry_raw_data is distinct from old.registry_raw_data then
      raise exception 'Tylko administrator lub system może zmienić pola weryfikacji rejestrowej.';
    end if;

    if new.rating_avg is distinct from old.rating_avg
      or new.reviews_count is distinct from old.reviews_count then
      raise exception 'Tylko system może zmienić agregaty ocen.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_inquiry_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- Authenticated admins may manage inquiries.
  if public.is_admin() then
    return new;
  end if;

  if old.offer_id is distinct from new.offer_id
    or old.company_id is distinct from new.company_id
    or old.sender_id is distinct from new.sender_id
    or old.subject is distinct from new.subject
    or old.message is distinct from new.message
    or old.quantity is distinct from new.quantity
    or old.deadline is distinct from new.deadline
    or old.buyer_name is distinct from new.buyer_name
    or old.buyer_company is distinct from new.buyer_company
    or old.buyer_email is distinct from new.buyer_email
    or old.buyer_phone is distinct from new.buyer_phone
    or old.branch is distinct from new.branch
    or old.service_type is distinct from new.service_type
    or old.quantity_scope is distinct from new.quantity_scope
    or old.expected_deadline is distinct from new.expected_deadline
    or old.budget is distinct from new.budget
    or old.source is distinct from new.source
    or old.created_at is distinct from new.created_at
  then
    raise exception 'Inquiry content and ownership fields cannot be changed after creation.';
  end if;

  if public.user_owns_company(old.company_id) then
    if old.status is distinct from new.status
      and new.status not in ('read', 'archived')
    then
      raise exception 'Offer owner can only set inquiry status to read or archived.';
    end if;

    if old.recipient_read_at is distinct from new.recipient_read_at
      and new.recipient_read_at is null
    then
      raise exception 'Offer owner cannot clear inquiry read timestamp.';
    end if;

    if old.lead_status is distinct from new.lead_status
      and new.lead_status not in ('new', 'in_progress', 'answered_outside_portal')
    then
      raise exception 'Offer owner can only set lead_status to new, in_progress, or answered_outside_portal.';
    end if;

    return new;
  end if;

  raise exception 'You are not allowed to update this inquiry.';
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_oferty_admin_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_limit integer;
  v_active_count integer;
begin
  if public.is_app_admin() then
    if tg_op = 'UPDATE' and new.moderation_status = 'published' and old.moderation_status is distinct from 'published' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.firmy f
      where f.id = new.firma_id and f.user_id = auth.uid()
    ) then
      raise exception 'Możesz tworzyć oferty tylko dla własnej firmy.';
    end if;

    select p.max_active_offers into v_limit
    from public.get_current_plan_for_firma(new.firma_id) p
    limit 1;

    if v_limit is not null then
      select count(*) into v_active_count
      from public.oferty o
      where o.firma_id = new.firma_id
        and o.status_display = 'aktywna'
        and o.moderation_status in ('pending', 'published')
        and o.valid_until >= current_date;

      if v_active_count >= v_limit then
        raise exception 'Osiągnięto limit aktywnych ofert dla bieżącego planu.';
      end if;
    end if;

    new.moderation_status := 'pending';
    new.verified := false;
    new.is_featured := false;
    new.featured_until := null;
    new.views_count := 0;
    new.inquiries_count := 0;
    new.published_at := null;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.firma_id is distinct from old.firma_id then
      raise exception 'Zmiana firmy przypisanej do oferty jest niedozwolona.';
    end if;

    if new.moderation_status is distinct from old.moderation_status then
      raise exception 'Tylko administrator może zmienić status moderacji.';
    end if;

    if new.verified is distinct from old.verified then
      raise exception 'Tylko administrator może zmienić status weryfikacji oferty.';
    end if;

    if new.is_featured is distinct from old.is_featured
      or new.featured_until is distinct from old.featured_until then
      raise exception 'Tylko administrator lub system może zmienić pola promocji oferty.';
    end if;

    if new.views_count is distinct from old.views_count
      or new.inquiries_count is distinct from old.inquiries_count then
      raise exception 'Tylko system może zmienić liczniki.';
    end if;

    if new.published_at is distinct from old.published_at then
      raise exception 'Tylko administrator może zmienić datę publikacji.';
    end if;

    if old.status_display <> 'aktywna' and new.status_display = 'aktywna' then
      select p.max_active_offers into v_limit
      from public.get_current_plan_for_firma(new.firma_id) p
      limit 1;

      if v_limit is not null then
        select count(*) into v_active_count
        from public.oferty o
        where o.firma_id = new.firma_id
          and o.id <> old.id
          and o.status_display = 'aktywna'
          and o.moderation_status in ('pending', 'published')
          and o.valid_until >= current_date;

        if v_active_count >= v_limit then
          raise exception 'Osiągnięto limit aktywnych ofert dla bieżącego planu.';
        end if;
      end if;
    end if;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_profiles_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.is_app_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.id is distinct from auth.uid() then
      raise exception 'Możesz utworzyć tylko własny profil.';
    end if;

    if new.role = 'admin' then
      raise exception 'Tylko administrator może utworzyć profil administratora.';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Zmiana identyfikatora profilu jest niedozwolona.';
    end if;

    if new.role = 'admin' and old.role is distinct from 'admin' then
      raise exception 'Tylko administrator może nadać rolę administratora.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_firma_rating(p_firma_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_avg numeric(3,2);
  v_count integer;
begin
  select coalesce(round(avg(rating)::numeric, 2), 0), count(*)::integer
  into v_avg, v_count
  from public.firma_opinie
  where reviewed_firma_id = p_firma_id
    and moderation_status = 'published';

  update public.firmy
  set rating_avg = v_avg,
      reviews_count = v_count,
      updated_at = now()
  where id = p_firma_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_capacity_request_interest_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_request_id uuid;
begin
  if tg_op = 'DELETE' then
    v_request_id := old.capacity_request_id;
  else
    v_request_id := new.capacity_request_id;
  end if;

  perform set_config('wolnemoce.refreshing_capacity_request_interest_count', 'true', true);

  update public.capacity_requests
  set interest_count = (
      select count(*)::integer
      from public.capacity_request_interests cri
      where cri.capacity_request_id = v_request_id
        and cri.status = 'new'
    ),
    updated_at = now()
  where id = v_request_id;

  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_offer_featured_state(p_oferta_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_until timestamptz;
begin
  select max(ends_at) into v_until
  from public.oferta_promotions
  where oferta_id = p_oferta_id
    and status = 'active'
    and payment_status in ('paid', 'not_required')
    and starts_at <= now()
    and ends_at >= now();

  update public.oferty
  set
    is_featured = (v_until is not null),
    featured_until = v_until,
    updated_at = now()
  where id = p_oferta_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_certificate_company_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  path_parts text[];
begin
  path_parts := string_to_array(object_name, '/');

  if array_length(path_parts, 1) < 5 then
    return null;
  end if;

  if path_parts[1] <> 'companies' then
    return null;
  end if;

  if path_parts[3] <> 'certificates' then
    return null;
  end if;

  return path_parts[2]::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_company_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  path_parts text[];
  parsed_company_id uuid;
begin
  path_parts := string_to_array(object_name, '/');

  if array_length(path_parts, 1) < 4 then
    return null;
  end if;

  if path_parts[1] <> 'companies' or path_parts[3] <> 'presentation' then
    return null;
  end if;

  begin
    parsed_company_id := path_parts[2]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_company_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_inquiry_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  parts text[];
  result uuid;
begin
  parts := string_to_array(object_name, '/');

  if array_length(parts, 1) < 3 then
    return null;
  end if;

  if parts[1] <> 'inquiries' then
    return null;
  end if;

  begin
    result := parts[2]::uuid;
  exception when others then
    return null;
  end;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_offer_image_offer_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  path_parts text[];
  parsed_offer_id uuid;
begin
  path_parts := string_to_array(object_name, '/');

  if array_length(path_parts, 1) < 3 then
    return null;
  end if;

  begin
    parsed_offer_id := path_parts[2]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_offer_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_offer_image_user_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
AS $function$
declare
  path_parts text[];
  parsed_user_id uuid;
begin
  path_parts := string_to_array(object_name, '/');

  if array_length(path_parts, 1) < 3 then
    return null;
  end if;

  begin
    parsed_user_id := path_parts[1]::uuid;
  exception
    when others then
      return null;
  end;

  return parsed_user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_project_company_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  path_parts text[];
begin
  path_parts := string_to_array(object_name, '/');

  if cardinality(path_parts) <> 5 then
    return null;
  end if;

  if path_parts[1] <> 'companies' or path_parts[3] <> 'projects' then
    return null;
  end if;

  if path_parts[5] is null or btrim(path_parts[5]) = '' then
    return null;
  end if;

  return path_parts[2]::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.storage_project_id_from_path(object_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  path_parts text[];
begin
  path_parts := string_to_array(object_name, '/');

  if cardinality(path_parts) <> 5 then
    return null;
  end if;

  if path_parts[1] <> 'companies' or path_parts[3] <> 'projects' then
    return null;
  end if;

  if path_parts[5] is null or btrim(path_parts[5]) = '' then
    return null;
  end if;

  return path_parts[4]::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$function$;

CREATE OR REPLACE FUNCTION public.update_firmy_search_vector()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.search_vector := to_tsvector(
    'simple',
    coalesce(new.nazwa, '') || ' ' ||
    coalesce(new.description, '') || ' ' ||
    coalesce(new.city, '') || ' ' ||
    coalesce(new.nip, '') || ' ' ||
    coalesce(new.regon, '') || ' ' ||
    coalesce(new.krs, '')
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.update_oferty_search_vector()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.search_vector := to_tsvector(
    'simple',
    coalesce(new.title, '') || ' ' ||
    coalesce(new.description, '') || ' ' ||
    coalesce(new.city, '') || ' ' ||
    coalesce(array_to_string(new.equipment, ' '), '') || ' ' ||
    coalesce(array_to_string(new.custom_certifications, ' '), '')
  );
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.user_owns_company(target_company_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.companies
    where id = target_company_id
      and user_id = auth.uid()
  );
$function$;

CREATE OR REPLACE FUNCTION public.user_owns_inquiry(target_inquiry_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.inquiries i
    where i.id = target_inquiry_id
      and public.user_owns_company(i.company_id)
  );
$function$;

CREATE OR REPLACE FUNCTION public.user_owns_offer(target_offer_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.offers o
    join public.companies c on c.id = o.company_id
    where o.id = target_offer_id
      and c.user_id = auth.uid()
  );
$function$;

CREATE OR REPLACE FUNCTION public.validate_capacity_request_interest()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_request_company_id uuid;
  v_request_is_available boolean;
begin
  if public.is_admin() or auth.role() = 'service_role' or session_user = 'postgres' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Interest user must match authenticated user.';
    end if;

    if not public.user_owns_company(new.company_id) then
      raise exception 'Interest company must belong to authenticated user.';
    end if;

    select cr.company_id,
      cr.status = 'active' and cr.expires_at > now()
    into v_request_company_id, v_request_is_available
    from public.capacity_requests cr
    where cr.id = new.capacity_request_id;

    if v_request_company_id is null then
      raise exception 'Capacity request does not exist.';
    end if;

    if not v_request_is_available then
      raise exception 'Capacity request is not active.';
    end if;

    if v_request_company_id = new.company_id then
      raise exception 'Company cannot express interest in its own capacity request.';
    end if;

    new.status = 'new';
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.capacity_request_id is distinct from new.capacity_request_id
      or old.company_id is distinct from new.company_id
      or old.user_id is distinct from new.user_id
      or old.created_at is distinct from new.created_at
    then
      raise exception 'Interest ownership fields cannot be changed.';
    end if;

    if not public.user_owns_company(old.company_id) then
      raise exception 'Interest company must belong to authenticated user.';
    end if;

    if new.status not in ('new', 'archived') then
      raise exception 'Invalid interest status.';
    end if;

    return new;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.validate_company_certificates_consistency()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if TG_OP = 'UPDATE' then
    if new.company_id is distinct from old.company_id then
      raise exception 'CERTIFICATE_COMPANY_CHANGE_NOT_ALLOWED';
    end if;
  end if;

  if new.file_path is not null and public.storage_certificate_company_id_from_path(new.file_path) is distinct from new.company_id then
    raise exception 'CERTIFICATE_FILE_PATH_COMPANY_MISMATCH';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.validate_company_project_image_consistency()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_project_company_id uuid;
  v_path_company_id uuid;
  v_path_project_id uuid;
  v_existing_count integer;
  v_is_admin boolean;
  v_is_technical_role boolean;
begin
  v_is_admin := public.is_admin();
  v_is_technical_role := auth.role() = 'service_role' or session_user = 'postgres';

  if tg_op = 'UPDATE' and not (v_is_admin or v_is_technical_role) then
    new.created_by := old.created_by;
  elsif tg_op = 'INSERT' and not (v_is_admin or v_is_technical_role) then
    new.created_by := auth.uid();
  end if;

  select company_id
  into v_project_company_id
  from public.company_projects
  where id = new.project_id;

  if v_project_company_id is null then
    raise exception 'PROJECT_IMAGE_PROJECT_NOT_FOUND';
  end if;

  if new.company_id is distinct from v_project_company_id then
    raise exception 'PROJECT_IMAGE_COMPANY_MISMATCH';
  end if;

  v_path_company_id := public.storage_project_company_id_from_path(new.storage_path);
  v_path_project_id := public.storage_project_id_from_path(new.storage_path);

  if v_path_company_id is null or v_path_project_id is null then
    raise exception 'PROJECT_IMAGE_STORAGE_PATH_INVALID';
  end if;

  if v_path_company_id is distinct from new.company_id then
    raise exception 'PROJECT_IMAGE_STORAGE_PATH_COMPANY_MISMATCH';
  end if;

  if v_path_project_id is distinct from new.project_id then
    raise exception 'PROJECT_IMAGE_STORAGE_PATH_PROJECT_MISMATCH';
  end if;

  perform pg_advisory_xact_lock(hashtext(new.project_id::text)::bigint);

  select count(*)
  into v_existing_count
  from public.company_project_images
  where project_id = new.project_id
    and id is distinct from new.id;

  if v_existing_count >= 3 then
    raise exception 'PROJECT_IMAGE_LIMIT_REACHED: A company project can have at most 3 images.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.verify_review_collaboration(p_review_id uuid, p_method wm_collaboration_verification_method, p_reference_type text DEFAULT NULL::text, p_reference_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text, p_evidence_data jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then
    raise exception 'Tylko administrator może potwierdzić współpracę przy opinii.';
  end if;

  update public.firma_opinie
  set verified_collaboration = true,
      collaboration_status = 'verified',
      collaboration_verification_method = p_method,
      collaboration_verified_at = now(),
      collaboration_verified_by = auth.uid(),
      collaboration_reference_type = p_reference_type,
      collaboration_reference_id = p_reference_id,
      collaboration_evidence_note = p_note,
      collaboration_evidence_data = coalesce(p_evidence_data, '{}'::jsonb),
      updated_at = now()
  where id = p_review_id;
end;
$function$;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "status" SET DEFAULT 'draft'::wm_ad_status;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "payment_status" SET DEFAULT 'unpaid'::wm_payment_status;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "impressions_count" SET DEFAULT 0;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "clicks_count" SET DEFAULT 0;

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."ad_campaigns" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."ad_campaigns" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."auth_profile_errors" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."auth_profile_errors" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."billing_events" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."billing_events" ALTER COLUMN "payload" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."billing_events" ALTER COLUMN "processed" SET DEFAULT false;

ALTER TABLE "public"."billing_events" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."billing_events" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."blog_articles" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."blog_articles" ALTER COLUMN "tags" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."blog_articles" ALTER COLUMN "status" SET DEFAULT 'draft'::wm_article_status;

ALTER TABLE "public"."blog_articles" ALTER COLUMN "views_count" SET DEFAULT 0;

ALTER TABLE "public"."blog_articles" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."blog_articles" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."blog_articles" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."blog_posts" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."blog_posts" ALTER COLUMN "status" SET DEFAULT 'draft'::text;

ALTER TABLE "public"."blog_posts" ALTER COLUMN "author_name" SET DEFAULT 'WolneMoce.pl'::text;

ALTER TABLE "public"."blog_posts" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."blog_posts" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."blog_posts" ALTER COLUMN "tags" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."blog_posts" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."branza_certyfikaty" ALTER COLUMN "is_required" SET DEFAULT false;

ALTER TABLE "public"."branza_certyfikaty" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."branza_certyfikaty" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."branza_certyfikaty" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."branza_podkategorie" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."branza_podkategorie" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."branza_podkategorie" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."branza_podkategorie" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."branza_podkategorie" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."branza_podkategorie" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."branza_technologie" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."branza_technologie" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."branza_technologie" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."branza_technologie" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."branza_technologie" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."branza_technologie" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."branze" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

COMMENT ON COLUMN "public"."branze"."parent_category" IS 'Pole informacyjne do grupowania branż w MVP. W przyszłości można je zastąpić relacją do tabeli kategorii głównych.';

COMMENT ON COLUMN "public"."branze"."description_long" IS 'Dłuższy opis branży pod landing page SEO i strony kategorii.';

ALTER TABLE "public"."branze" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."branze" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."branze" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."branze" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."branze" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."capacity_request_interests" IS 'Producer interest in demand-side production requests. Contact exchange remains manual outside Sprint 12A.';

ALTER TABLE "public"."capacity_request_interests" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."capacity_request_interests" ALTER COLUMN "status" SET DEFAULT 'new'::text;

ALTER TABLE "public"."capacity_request_interests" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."capacity_request_interests" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."capacity_request_interests" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."capacity_requests" IS 'Demand-side production requests. Public code must use explicit column whitelists and never expose admin_note or company contact data.';

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "budget_type" SET DEFAULT 'not_provided'::text;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "technical_documentation_available" SET DEFAULT false;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "status" SET DEFAULT 'pending'::text;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "contact_visibility" SET DEFAULT 'hidden'::text;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "is_featured" SET DEFAULT false;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "views_count" SET DEFAULT 0;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "interest_count" SET DEFAULT 0;

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "expires_at" SET DEFAULT (now() + '30 days'::interval);

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."capacity_requests" ALTER COLUMN "updated_at" SET DEFAULT now();

COMMENT ON COLUMN "public"."capacity_requests"."rejection_reason" IS 'User-facing reason shown to request owner when a capacity request is rejected. Not public.';

ALTER TABLE "public"."capacity_requests" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."certyfikaty" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."certyfikaty" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."certyfikaty" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."certyfikaty" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."certyfikaty" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."companies" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."companies" ALTER COLUMN "is_verified" SET DEFAULT false;

ALTER TABLE "public"."companies" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."companies" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."companies" ALTER COLUMN "service_types" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."companies" ALTER COLUMN "industries" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."companies" ALTER COLUMN "plan" SET DEFAULT 'free'::text;

ALTER TABLE "public"."companies" ALTER COLUMN "pkd_codes" SET DEFAULT '[]'::jsonb;

ALTER TABLE "public"."companies" ALTER COLUMN "country_code" SET DEFAULT 'PL'::text;

ALTER TABLE "public"."companies" ALTER COLUMN "verification_method" SET DEFAULT 'manual'::text;

ALTER TABLE "public"."companies" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_certificates" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_certificates" ALTER COLUMN "visibility" SET DEFAULT 'public'::text;

ALTER TABLE "public"."company_certificates" ALTER COLUMN "verification_status" SET DEFAULT 'declared'::text;

ALTER TABLE "public"."company_certificates" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_certificates" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."company_certificates" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "message_type" SET DEFAULT 'public_company_inquiry'::text;

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "source_locale" SET DEFAULT 'pl'::text;

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "delivery_status" SET DEFAULT 'pending'::text;

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_contact_messages" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."company_contact_messages" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_contact_settings" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_contact_settings" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."company_contact_settings" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_entitlement_changes" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_entitlement_changes" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_entitlement_changes" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_plan_changes" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_plan_changes" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_plan_changes" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."company_project_images" IS 'Storage metadata for company project images. Do not use select(*) from client code; created_by is protected by column grants.';

ALTER TABLE "public"."company_project_images" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_project_images" ALTER COLUMN "display_order" SET DEFAULT 0;

ALTER TABLE "public"."company_project_images" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_project_images" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."company_projects" IS 'Moderated public examples of company work. Do not use select(*) from client code; sensitive moderation columns are protected by column grants.';

ALTER TABLE "public"."company_projects" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_projects" ALTER COLUMN "technology" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."company_projects" ALTER COLUMN "industry" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."company_projects" ALTER COLUMN "nda_confirmation" SET DEFAULT false;

ALTER TABLE "public"."company_projects" ALTER COLUMN "status" SET DEFAULT 'draft'::text;

ALTER TABLE "public"."company_projects" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_projects" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."company_projects" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."company_verification_reviews" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."company_verification_reviews" ALTER COLUMN "verified_at" SET DEFAULT now();

ALTER TABLE "public"."company_verification_reviews" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."company_verification_reviews" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."contact_messages" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."contact_messages" ALTER COLUMN "status" SET DEFAULT 'new'::text;

ALTER TABLE "public"."contact_messages" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."contact_messages" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "address_type" SET DEFAULT 'registered_office'::wm_address_type;

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "country" SET DEFAULT 'Polska'::text;

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "is_primary" SET DEFAULT false;

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "is_public" SET DEFAULT false;

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_adresy" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."firma_adresy" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_branze" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_branze" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "moderation_status" SET DEFAULT 'pending'::wm_moderation_status;

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "verified_collaboration" SET DEFAULT false;

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "collaboration_status" SET DEFAULT 'unverified'::wm_collaboration_status;

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "collaboration_evidence_data" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_opinie" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."firma_opinie" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_subscriptions" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firma_subscriptions" ALTER COLUMN "status" SET DEFAULT 'active'::wm_subscription_status;

ALTER TABLE "public"."firma_subscriptions" ALTER COLUMN "starts_at" SET DEFAULT now();

ALTER TABLE "public"."firma_subscriptions" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_subscriptions" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."firma_subscriptions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "verification_type" SET DEFAULT 'basic_registry_check'::text;

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "status" SET DEFAULT 'pending'::wm_verification_status;

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "payment_status" SET DEFAULT 'not_required'::wm_payment_status;

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "requested_at" SET DEFAULT now();

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_verification_requests" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."firma_verification_requests" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."firma_weryfikacje" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firma_weryfikacje" ALTER COLUMN "raw_response" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."firma_weryfikacje" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firma_weryfikacje" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."firmy" IS 'Profile firm/vendorów w portalu WolneMoce.pl.';

ALTER TABLE "public"."firmy" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."firmy" ALTER COLUMN "current_plan_code" SET DEFAULT 'vendor_free'::text;

COMMENT ON COLUMN "public"."firmy"."current_plan_code" IS 'Plan widoczny operacyjnie. Ceny i limity planów są w subscription_plans.';

ALTER TABLE "public"."firmy" ALTER COLUMN "verification_status" SET DEFAULT 'not_verified'::wm_verification_status;

ALTER TABLE "public"."firmy" ALTER COLUMN "is_verified" SET DEFAULT false;

ALTER TABLE "public"."firmy" ALTER COLUMN "registry_raw_data" SET DEFAULT '{}'::jsonb;

COMMENT ON COLUMN "public"."firmy"."registry_raw_data" IS 'Surowe dane z API rejestrów. Nie wyświetlać publicznie.';

ALTER TABLE "public"."firmy" ALTER COLUMN "rating_avg" SET DEFAULT 0;

ALTER TABLE "public"."firmy" ALTER COLUMN "reviews_count" SET DEFAULT 0;

ALTER TABLE "public"."firmy" ALTER COLUMN "profile_completed" SET DEFAULT false;

ALTER TABLE "public"."firmy" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."firmy" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."firmy" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."inquiries" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::text;

ALTER TABLE "public"."inquiries" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."inquiries" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."inquiries" ALTER COLUMN "source" SET DEFAULT 'offer'::text;

ALTER TABLE "public"."inquiries" ALTER COLUMN "lead_status" SET DEFAULT 'new'::text;

COMMENT ON COLUMN "public"."inquiries"."lead_status" IS 'Business workflow status for RFQ lead handling. Read/unread is tracked separately by recipient_read_at; archiving remains tracked by status=archived.';

ALTER TABLE "public"."inquiries" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."inquiry_attachments" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."inquiry_attachments" ALTER COLUMN "storage_bucket" SET DEFAULT 'inquiry-attachments'::text;

ALTER TABLE "public"."inquiry_attachments" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."inquiry_attachments" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."lead_unlocks" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."lead_unlocks" ALTER COLUMN "unlock_method" SET DEFAULT 'paid'::wm_lead_unlock_method;

ALTER TABLE "public"."lead_unlocks" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."lead_unlocks" ALTER COLUMN "payment_status" SET DEFAULT 'pending'::wm_payment_status;

ALTER TABLE "public"."lead_unlocks" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."lead_unlocks" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."monetization_products" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "billing_period" SET DEFAULT 'one_time'::wm_billing_period;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "is_custom_pricing" SET DEFAULT false;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "metadata" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."monetization_products" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."monetization_products" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."monetization_products" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."newsletter_subscribers" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."newsletter_subscribers" ALTER COLUMN "consent_marketing" SET DEFAULT true;

ALTER TABLE "public"."newsletter_subscribers" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."newsletter_subscribers" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."oferta_certyfikaty" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."oferta_certyfikaty" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."oferta_podkategorie" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."oferta_podkategorie" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "status" SET DEFAULT 'pending'::wm_promotion_status;

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "starts_at" SET DEFAULT now();

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "payment_status" SET DEFAULT 'unpaid'::wm_payment_status;

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."oferta_promotions" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."oferta_promotions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."oferty" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."oferty" ALTER COLUMN "equipment" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."oferty" ALTER COLUMN "custom_certifications" SET DEFAULT '{}'::text[];

ALTER TABLE "public"."oferty" ALTER COLUMN "price_type" SET DEFAULT 'na_zapytanie'::wm_price_type;

ALTER TABLE "public"."oferty" ALTER COLUMN "gallery_urls" SET DEFAULT '[]'::jsonb;

ALTER TABLE "public"."oferty" ALTER COLUMN "status_display" SET DEFAULT 'aktywna'::wm_offer_status_display;

ALTER TABLE "public"."oferty" ALTER COLUMN "moderation_status" SET DEFAULT 'pending'::wm_moderation_status;

ALTER TABLE "public"."oferty" ALTER COLUMN "verified" SET DEFAULT false;

ALTER TABLE "public"."oferty" ALTER COLUMN "is_featured" SET DEFAULT false;

ALTER TABLE "public"."oferty" ALTER COLUMN "views_count" SET DEFAULT 0;

ALTER TABLE "public"."oferty" ALTER COLUMN "inquiries_count" SET DEFAULT 0;

ALTER TABLE "public"."oferty" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."oferty" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."oferty" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."offer_images" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."offer_images" ALTER COLUMN "sort_order" SET DEFAULT 0;

ALTER TABLE "public"."offer_images" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."offer_images" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."offers" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."offers" ALTER COLUMN "status" SET DEFAULT 'pending'::offer_status;

ALTER TABLE "public"."offers" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."offers" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."offers" ALTER COLUMN "is_featured" SET DEFAULT false;

ALTER TABLE "public"."offers" ALTER COLUMN "featured_priority" SET DEFAULT 0;

ALTER TABLE "public"."offers" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "status" SET DEFAULT 'pending'::wm_payment_status;

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "metadata" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."payment_transactions" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."payment_transactions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."plan_config" ALTER COLUMN "can_feature_offers" SET DEFAULT false;

ALTER TABLE "public"."plan_config" ALTER COLUMN "monthly_bumps_limit" SET DEFAULT 0;

ALTER TABLE "public"."plan_config" ALTER COLUMN "moderation_priority" SET DEFAULT 0;

ALTER TABLE "public"."plan_config" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."plan_config" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."plan_config" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."portal_events" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."portal_events" ALTER COLUMN "metadata" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."portal_events" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."portal_events" ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE "public"."profiles" IS 'Publiczny profil użytkownika aplikacji, powiązany z auth.users.';

ALTER TABLE "public"."profiles" ALTER COLUMN "role" SET DEFAULT 'user'::user_role;

COMMENT ON COLUMN "public"."profiles"."role" IS 'Rola aplikacyjna: buyer, vendor, admin. Admin powinien być nadawany przez service role lub app_metadata.';

ALTER TABLE "public"."profiles" ALTER COLUMN "profile_completed" SET DEFAULT false;

ALTER TABLE "public"."profiles" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."profiles" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."rfq_contact_details" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."rfq_contact_details" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."rfq_contact_details" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."rfq_inquiries" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."rfq_inquiries" ALTER COLUMN "budget_currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."rfq_inquiries" ALTER COLUMN "status" SET DEFAULT 'new'::wm_rfq_status;

ALTER TABLE "public"."rfq_inquiries" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."rfq_inquiries" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."rfq_inquiries" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."service_requests" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."service_requests" ALTER COLUMN "status" SET DEFAULT 'pending'::text;

ALTER TABLE "public"."service_requests" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."service_requests" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."service_requests" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "currency" SET DEFAULT 'PLN'::text;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "billing_period" SET DEFAULT 'monthly'::wm_billing_period;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "is_custom_pricing" SET DEFAULT false;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "website_visible" SET DEFAULT false;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "analytics_enabled" SET DEFAULT false;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "priority_visibility" SET DEFAULT false;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "api_access" SET DEFAULT false;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "features" SET DEFAULT '{}'::jsonb;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "display_order" SET DEFAULT 100;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "is_active" SET DEFAULT true;

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "public"."subscription_plans" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "public"."subscription_plans" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_clicks_count_check" CHECK ((clicks_count >= 0));

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_dates_check" CHECK (((ends_at IS NULL) OR (starts_at IS NULL) OR (ends_at > starts_at)));

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_impressions_count_check" CHECK ((impressions_count >= 0));

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."auth_profile_errors" ADD CONSTRAINT "auth_profile_errors_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."billing_events" ADD CONSTRAINT "billing_events_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."blog_articles" ADD CONSTRAINT "blog_articles_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."blog_articles" ADD CONSTRAINT "blog_articles_slug_format" CHECK ((slug ~ '^[a-z0-9-]+$'::text));

ALTER TABLE "public"."blog_articles" ADD CONSTRAINT "blog_articles_slug_key" UNIQUE (slug);

ALTER TABLE "public"."blog_articles" ADD CONSTRAINT "blog_articles_views_count_check" CHECK ((views_count >= 0));

ALTER TABLE "public"."blog_posts" ADD CONSTRAINT "blog_posts_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."blog_posts" ADD CONSTRAINT "blog_posts_slug_key" UNIQUE (slug);

ALTER TABLE "public"."blog_posts" ADD CONSTRAINT "blog_posts_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])));

ALTER TABLE "public"."branza_certyfikaty" ADD CONSTRAINT "branza_certyfikaty_pkey" PRIMARY KEY (branza_id, certyfikat_id);

ALTER TABLE "public"."branza_podkategorie" ADD CONSTRAINT "branza_podkategorie_branza_id_slug_key" UNIQUE (branza_id, slug);

ALTER TABLE "public"."branza_podkategorie" ADD CONSTRAINT "branza_podkategorie_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."branza_podkategorie" ADD CONSTRAINT "branza_podkategorie_slug_format" CHECK ((slug ~ '^[a-z0-9-]+$'::text));

ALTER TABLE "public"."branza_technologie" ADD CONSTRAINT "branza_technologie_branza_id_slug_key" UNIQUE (branza_id, slug);

ALTER TABLE "public"."branza_technologie" ADD CONSTRAINT "branza_technologie_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."branza_technologie" ADD CONSTRAINT "branza_technologie_slug_format" CHECK ((slug ~ '^[a-z0-9-]+$'::text));

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_code_format" CHECK ((code ~ '^[A-Z0-9_]{2,20}$'::text));

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_code_key" UNIQUE (code);

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_name_pl_key" UNIQUE (name_pl);

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_slug_format" CHECK ((slug ~ '^[a-z0-9-]+$'::text));

ALTER TABLE "public"."branze" ADD CONSTRAINT "branze_slug_key" UNIQUE (slug);

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'archived'::text])));

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_unique_company" UNIQUE (capacity_request_id, company_id);

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_budget_range_check" CHECK (((budget_type <> 'range'::text) OR ((budget_min IS NOT NULL) AND (budget_max IS NOT NULL) AND (budget_min >= (0)::numeric) AND (budget_max >= budget_min))));

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_budget_type_check" CHECK ((budget_type = ANY (ARRAY['not_provided'::text, 'indicative'::text, 'range'::text])));

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_contact_visibility_hidden_check" CHECK ((contact_visibility = 'hidden'::text));

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_description_length_check" CHECK ((char_length(description) >= 150));

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_quantity_check" CHECK (((quantity IS NULL) OR (quantity >= (0)::numeric)));

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_slug_key" UNIQUE (slug);

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'pending'::text, 'active'::text, 'rejected'::text, 'expired'::text, 'archived'::text])));

ALTER TABLE "public"."certyfikaty" ADD CONSTRAINT "certyfikaty_code_format" CHECK ((code ~ '^[A-Z0-9_+-]{2,40}$'::text));

ALTER TABLE "public"."certyfikaty" ADD CONSTRAINT "certyfikaty_code_key" UNIQUE (code);

ALTER TABLE "public"."certyfikaty" ADD CONSTRAINT "certyfikaty_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."certyfikaty" ADD CONSTRAINT "certyfikaty_slug_format" CHECK ((slug ~ '^[a-z0-9-]+$'::text));

ALTER TABLE "public"."certyfikaty" ADD CONSTRAINT "certyfikaty_slug_key" UNIQUE (slug);

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_country_code" CHECK ((country_code ~ '^[A-Z]{2}$'::text));

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_plan" CHECK ((plan = ANY (ARRAY['free'::text, 'pro'::text, 'enterprise'::text])));

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_registered_address" CHECK (((registered_address IS NULL) OR (btrim(registered_address) <> ''::text)));

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_registration_number" CHECK (((registration_number IS NULL) OR (btrim(registration_number) <> ''::text)));

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_tax_id" CHECK (((tax_id IS NULL) OR (btrim(tax_id) <> ''::text)));

ALTER TABLE "public"."companies" ADD CONSTRAINT "chk_companies_verification_method" CHECK ((verification_method = ANY (ARRAY['manual'::text, 'gus'::text, 'foreign_manual'::text])));

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_custom_active_pending_offer_limit_check" CHECK (((custom_active_pending_offer_limit IS NULL) OR (custom_active_pending_offer_limit >= 0)));

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_nip_key" UNIQUE (nip);

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_allowed_file_bucket" CHECK (((file_bucket IS NULL) OR (file_bucket = ANY (ARRAY['company-certificates-public'::text, 'company-certificates-private'::text]))));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_allowed_mime_type" CHECK (((mime_type IS NULL) OR (mime_type = ANY (ARRAY['application/pdf'::text, 'image/jpeg'::text, 'image/png'::text]))));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_file_consistency" CHECK ((((file_bucket IS NULL) AND (file_path IS NULL) AND (file_name IS NULL) AND (mime_type IS NULL) AND (size_bytes IS NULL)) OR ((file_bucket IS NOT NULL) AND (file_path IS NOT NULL) AND (file_name IS NOT NULL) AND (mime_type IS NOT NULL) AND (size_bytes IS NOT NULL))));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_name_not_blank" CHECK ((length(TRIM(BOTH FROM name)) > 0));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_size_limit" CHECK (((size_bytes IS NULL) OR (size_bytes <= 5242880)));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_size_positive" CHECK (((size_bytes IS NULL) OR (size_bytes > 0)));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_verification_status_check" CHECK ((verification_status = ANY (ARRAY['declared'::text, 'admin_verified'::text, 'rejected'::text])));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_visibility_bucket_match" CHECK (((file_bucket IS NULL) OR ((visibility = 'public'::text) AND (file_bucket = 'company-certificates-public'::text)) OR ((visibility = 'private'::text) AND (file_bucket = 'company-certificates-private'::text))));

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_visibility_check" CHECK ((visibility = ANY (ARRAY['public'::text, 'private'::text])));

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_delivery_status_check" CHECK ((delivery_status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text])));

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_message_type_check" CHECK ((message_type = ANY (ARRAY['public_company_inquiry'::text, 'admin_company_message'::text])));

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_public_inquiry_check" CHECK (((message_type <> 'public_company_inquiry'::text) OR ((sender_name IS NOT NULL) AND ((length(sender_name) >= 2) AND (length(sender_name) <= 120)) AND (sender_company_name IS NOT NULL) AND ((length(sender_company_name) >= 2) AND (length(sender_company_name) <= 160)) AND (sender_email IS NOT NULL) AND (length(sender_email) <= 254) AND ((sender_phone IS NULL) OR (length(sender_phone) <= 50)) AND ((length(subject) >= 3) AND (length(subject) <= 200)) AND ((length(message) >= 20) AND (length(message) <= 3000)) AND (source_locale = ANY (ARRAY['pl'::text, 'en'::text, 'de'::text, 'uk'::text, 'es'::text, 'fr'::text])))));

ALTER TABLE "public"."company_contact_settings" ADD CONSTRAINT "company_contact_settings_email_format_check" CHECK (((contact_email IS NULL) OR (contact_email = ''::text) OR (contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'::text)));

ALTER TABLE "public"."company_contact_settings" ADD CONSTRAINT "company_contact_settings_pkey" PRIMARY KEY (company_id);

ALTER TABLE "public"."company_entitlement_changes" ADD CONSTRAINT "company_entitlement_changes_field_name_check" CHECK ((field_name = 'custom_active_pending_offer_limit'::text));

ALTER TABLE "public"."company_entitlement_changes" ADD CONSTRAINT "company_entitlement_changes_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_entitlement_changes" ADD CONSTRAINT "company_entitlement_changes_reason_length_check" CHECK ((length(TRIM(BOTH FROM reason)) >= 3));

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_reason_length_check" CHECK ((length(TRIM(BOTH FROM reason)) >= 3));

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_display_order_check" CHECK ((display_order >= 0));

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_project_display_order_unique" UNIQUE (project_id, display_order);

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_project_storage_path_unique" UNIQUE (project_id, storage_path);

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_company_slug_unique" UNIQUE (company_id, slug);

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_description_length_check" CHECK (((length(TRIM(BOTH FROM description)) >= 20) AND (length(TRIM(BOTH FROM description)) <= 800)));

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_industry_count_check" CHECK (((cardinality(industry) >= 0) AND (cardinality(industry) <= 5)));

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_nda_required_for_review_check" CHECK (((status <> ALL (ARRAY['pending'::text, 'published'::text])) OR (nda_confirmation IS TRUE)));

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'pending'::text, 'published'::text, 'rejected'::text, 'archived'::text])));

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_technology_count_check" CHECK (((cardinality(technology) >= 1) AND (cardinality(technology) <= 5)));

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_title_length_check" CHECK (((length(TRIM(BOTH FROM title)) >= 3) AND (length(TRIM(BOTH FROM title)) <= 100)));

ALTER TABLE "public"."company_verification_reviews" ADD CONSTRAINT "company_verification_reviews_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."contact_messages" ADD CONSTRAINT "contact_messages_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."contact_messages" ADD CONSTRAINT "contact_messages_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'read'::text, 'handled'::text, 'archived'::text])));

ALTER TABLE "public"."firma_adresy" ADD CONSTRAINT "firma_adresy_latitude_check" CHECK (((latitude IS NULL) OR ((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric))));

ALTER TABLE "public"."firma_adresy" ADD CONSTRAINT "firma_adresy_longitude_check" CHECK (((longitude IS NULL) OR ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric))));

ALTER TABLE "public"."firma_adresy" ADD CONSTRAINT "firma_adresy_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firma_branze" ADD CONSTRAINT "firma_branze_pkey" PRIMARY KEY (firma_id, branza_id);

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_comment_check" CHECK ((char_length(comment) >= 20));

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_no_self_review" CHECK (((reviewer_firma_id IS NULL) OR (reviewer_firma_id <> reviewed_firma_id)));

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_rating_check" CHECK (((rating >= 1) AND (rating <= 5)));

ALTER TABLE "public"."firma_subscriptions" ADD CONSTRAINT "firma_subscriptions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firma_verification_requests" ADD CONSTRAINT "firma_verification_requests_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firma_weryfikacje" ADD CONSTRAINT "firma_weryfikacje_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_description_check" CHECK (((description IS NULL) OR (char_length(description) >= 80)));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_founded_year_check" CHECK (((founded_year IS NULL) OR ((founded_year >= 1800) AND (founded_year <= (EXTRACT(year FROM now()))::integer))));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_krs_check" CHECK (((krs IS NULL) OR (krs ~ '^[0-9]{10}$'::text)));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_nip_check" CHECK ((nip ~ '^[0-9]{10}$'::text));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_nip_key" UNIQUE (nip);

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_rating_avg_check" CHECK (((rating_avg >= (0)::numeric) AND (rating_avg <= (5)::numeric)));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_regon_check" CHECK (((regon IS NULL) OR (regon ~ '^[0-9]{9,14}$'::text)));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_reviews_count_check" CHECK ((reviews_count >= 0));

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_slug_key" UNIQUE (slug);

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_user_id_key" UNIQUE (user_id);

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_lead_status_check" CHECK ((lead_status = ANY (ARRAY['new'::text, 'in_progress'::text, 'answered_outside_portal'::text])));

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'read'::text, 'archived'::text])));

ALTER TABLE "public"."inquiry_attachments" ADD CONSTRAINT "inquiry_attachments_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_rfq_id_firma_id_key" UNIQUE (rfq_id, firma_id);

ALTER TABLE "public"."monetization_products" ADD CONSTRAINT "monetization_products_code_format" CHECK ((code ~ '^[a-z0-9_]{2,80}$'::text));

ALTER TABLE "public"."monetization_products" ADD CONSTRAINT "monetization_products_code_key" UNIQUE (code);

ALTER TABLE "public"."monetization_products" ADD CONSTRAINT "monetization_products_duration_days_check" CHECK (((duration_days IS NULL) OR (duration_days > 0)));

ALTER TABLE "public"."monetization_products" ADD CONSTRAINT "monetization_products_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."newsletter_subscribers" ADD CONSTRAINT "newsletter_subscribers_email_key" UNIQUE (email);

ALTER TABLE "public"."newsletter_subscribers" ADD CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."oferta_certyfikaty" ADD CONSTRAINT "oferta_certyfikaty_pkey" PRIMARY KEY (oferta_id, certyfikat_id);

ALTER TABLE "public"."oferta_podkategorie" ADD CONSTRAINT "oferta_podkategorie_pkey" PRIMARY KEY (oferta_id, podkategoria_id);

ALTER TABLE "public"."oferta_promotions" ADD CONSTRAINT "oferta_promotions_dates_check" CHECK ((ends_at > starts_at));

ALTER TABLE "public"."oferta_promotions" ADD CONSTRAINT "oferta_promotions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_capacity_value_check" CHECK ((capacity_value > (0)::numeric));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_description_check" CHECK ((char_length(description) >= 100));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_gallery_urls_check" CHECK ((jsonb_typeof(gallery_urls) = 'array'::text));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_inquiries_count_check" CHECK ((inquiries_count >= 0));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_price_value_check" CHECK (((price_value IS NULL) OR (price_value >= (0)::numeric)));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_price_value_required_when_not_inquiry" CHECK ((((price_type = 'na_zapytanie'::wm_price_type) AND (price_value IS NULL)) OR ((price_type = ANY (ARRAY['od_x_pln'::wm_price_type, 'ryczalt'::wm_price_type])) AND (price_value IS NOT NULL))));

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_slug_key" UNIQUE (slug);

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_views_count_check" CHECK ((views_count >= 0));

ALTER TABLE "public"."offer_images" ADD CONSTRAINT "offer_images_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."offer_images" ADD CONSTRAINT "offer_images_sort_order_check" CHECK ((sort_order >= 0));

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_featured_priority_nonnegative" CHECK ((featured_priority >= 0));

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_slug_key" UNIQUE (slug);

ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_amount_check" CHECK ((amount >= (0)::numeric));

ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."plan_config" ADD CONSTRAINT "chk_max_active_pending_offers" CHECK (((max_active_pending_offers IS NULL) OR (max_active_pending_offers >= 0)));

ALTER TABLE "public"."plan_config" ADD CONSTRAINT "chk_moderation_priority" CHECK ((moderation_priority >= 0));

ALTER TABLE "public"."plan_config" ADD CONSTRAINT "chk_monthly_bumps_limit" CHECK ((monthly_bumps_limit >= 0));

ALTER TABLE "public"."plan_config" ADD CONSTRAINT "chk_plan_key" CHECK ((plan_key = ANY (ARRAY['free'::text, 'pro'::text, 'enterprise'::text])));

ALTER TABLE "public"."plan_config" ADD CONSTRAINT "plan_config_pkey" PRIMARY KEY (plan_key);

ALTER TABLE "public"."portal_events" ADD CONSTRAINT "portal_events_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."rfq_contact_details" ADD CONSTRAINT "rfq_contact_details_pkey" PRIMARY KEY (rfq_id);

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_budget_amount_check" CHECK (((budget_amount IS NULL) OR (budget_amount >= (0)::numeric)));

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_message_check" CHECK ((char_length(message) >= 10));

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."service_requests" ADD CONSTRAINT "service_requests_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."service_requests" ADD CONSTRAINT "service_requests_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));

ALTER TABLE "public"."subscription_plans" ADD CONSTRAINT "subscription_plans_code_format" CHECK ((code ~ '^[a-z0-9_]{2,50}$'::text));

ALTER TABLE "public"."subscription_plans" ADD CONSTRAINT "subscription_plans_code_key" UNIQUE (code);

ALTER TABLE "public"."subscription_plans" ADD CONSTRAINT "subscription_plans_max_active_offers_check" CHECK (((max_active_offers IS NULL) OR (max_active_offers >= 0)));

ALTER TABLE "public"."subscription_plans" ADD CONSTRAINT "subscription_plans_monthly_included_leads_check" CHECK (((monthly_included_leads IS NULL) OR (monthly_included_leads >= 0)));

ALTER TABLE "public"."subscription_plans" ADD CONSTRAINT "subscription_plans_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE SET NULL;

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."ad_campaigns" ADD CONSTRAINT "ad_campaigns_product_id_fkey" FOREIGN KEY (product_id) REFERENCES monetization_products(id) ON DELETE SET NULL;

ALTER TABLE "public"."billing_events" ADD CONSTRAINT "billing_events_related_payment_id_fkey" FOREIGN KEY (related_payment_id) REFERENCES payment_transactions(id) ON DELETE SET NULL;

ALTER TABLE "public"."blog_posts" ADD CONSTRAINT "blog_posts_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."blog_posts" ADD CONSTRAINT "blog_posts_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."branza_certyfikaty" ADD CONSTRAINT "branza_certyfikaty_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE CASCADE;

ALTER TABLE "public"."branza_certyfikaty" ADD CONSTRAINT "branza_certyfikaty_certyfikat_id_fkey" FOREIGN KEY (certyfikat_id) REFERENCES certyfikaty(id) ON DELETE CASCADE;

ALTER TABLE "public"."branza_podkategorie" ADD CONSTRAINT "branza_podkategorie_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE CASCADE;

ALTER TABLE "public"."branza_technologie" ADD CONSTRAINT "branza_technologie_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE CASCADE;

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_capacity_request_id_fkey" FOREIGN KEY (capacity_request_id) REFERENCES capacity_requests(id) ON DELETE CASCADE;

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."capacity_request_interests" ADD CONSTRAINT "capacity_request_interests_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."capacity_requests" ADD CONSTRAINT "capacity_requests_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_plan_config_fk" FOREIGN KEY (plan) REFERENCES plan_config(plan_key);

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_certificates" ADD CONSTRAINT "company_certificates_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES profiles(id);

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;

ALTER TABLE "public"."company_contact_messages" ADD CONSTRAINT "company_contact_messages_created_by_user_id_fkey" FOREIGN KEY (created_by_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."company_contact_settings" ADD CONSTRAINT "company_contact_settings_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_entitlement_changes" ADD CONSTRAINT "company_entitlement_changes_changed_by_fkey" FOREIGN KEY (changed_by) REFERENCES auth.users(id);

ALTER TABLE "public"."company_entitlement_changes" ADD CONSTRAINT "company_entitlement_changes_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_changed_by_fkey" FOREIGN KEY (changed_by) REFERENCES auth.users(id);

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_new_plan_fk" FOREIGN KEY (new_plan) REFERENCES plan_config(plan_key);

ALTER TABLE "public"."company_plan_changes" ADD CONSTRAINT "company_plan_changes_old_plan_fk" FOREIGN KEY (old_plan) REFERENCES plan_config(plan_key);

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."company_project_images" ADD CONSTRAINT "company_project_images_project_id_fkey" FOREIGN KEY (project_id) REFERENCES company_projects(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."company_projects" ADD CONSTRAINT "company_projects_moderated_by_fkey" FOREIGN KEY (moderated_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."company_verification_reviews" ADD CONSTRAINT "company_verification_reviews_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."company_verification_reviews" ADD CONSTRAINT "company_verification_reviews_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES auth.users(id);

ALTER TABLE "public"."firma_adresy" ADD CONSTRAINT "firma_adresy_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_branze" ADD CONSTRAINT "firma_branze_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE RESTRICT;

ALTER TABLE "public"."firma_branze" ADD CONSTRAINT "firma_branze_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_collaboration_verified_by_fkey" FOREIGN KEY (collaboration_verified_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_related_oferta_id_fkey" FOREIGN KEY (related_oferta_id) REFERENCES oferty(id) ON DELETE SET NULL;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_related_rfq_id_fkey" FOREIGN KEY (related_rfq_id) REFERENCES rfq_inquiries(id) ON DELETE SET NULL;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_reviewed_firma_id_fkey" FOREIGN KEY (reviewed_firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_reviewer_firma_id_fkey" FOREIGN KEY (reviewer_firma_id) REFERENCES firmy(id) ON DELETE SET NULL;

ALTER TABLE "public"."firma_opinie" ADD CONSTRAINT "firma_opinie_reviewer_user_id_fkey" FOREIGN KEY (reviewer_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_subscriptions" ADD CONSTRAINT "firma_subscriptions_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_subscriptions" ADD CONSTRAINT "firma_subscriptions_plan_id_fkey" FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE RESTRICT;

ALTER TABLE "public"."firma_verification_requests" ADD CONSTRAINT "firma_verification_requests_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_verification_requests" ADD CONSTRAINT "firma_verification_requests_requested_by_fkey" FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."firma_verification_requests" ADD CONSTRAINT "firma_verification_requests_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."firma_weryfikacje" ADD CONSTRAINT "firma_weryfikacje_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_current_plan_code_fkey" FOREIGN KEY (current_plan_code) REFERENCES subscription_plans(code);

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."firmy" ADD CONSTRAINT "firmy_verified_by_fkey" FOREIGN KEY (verified_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_offer_id_fkey" FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE;

ALTER TABLE "public"."inquiries" ADD CONSTRAINT "inquiries_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."inquiry_attachments" ADD CONSTRAINT "inquiry_attachments_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."inquiry_attachments" ADD CONSTRAINT "inquiry_attachments_inquiry_id_fkey" FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE;

ALTER TABLE "public"."inquiry_attachments" ADD CONSTRAINT "inquiry_attachments_offer_id_fkey" FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE SET NULL;

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_product_id_fkey" FOREIGN KEY (product_id) REFERENCES monetization_products(id) ON DELETE SET NULL;

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_rfq_id_fkey" FOREIGN KEY (rfq_id) REFERENCES rfq_inquiries(id) ON DELETE CASCADE;

ALTER TABLE "public"."lead_unlocks" ADD CONSTRAINT "lead_unlocks_unlocked_by_user_id_fkey" FOREIGN KEY (unlocked_by_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."oferta_certyfikaty" ADD CONSTRAINT "oferta_certyfikaty_certyfikat_id_fkey" FOREIGN KEY (certyfikat_id) REFERENCES certyfikaty(id) ON DELETE RESTRICT;

ALTER TABLE "public"."oferta_certyfikaty" ADD CONSTRAINT "oferta_certyfikaty_oferta_id_fkey" FOREIGN KEY (oferta_id) REFERENCES oferty(id) ON DELETE CASCADE;

ALTER TABLE "public"."oferta_podkategorie" ADD CONSTRAINT "oferta_podkategorie_oferta_id_fkey" FOREIGN KEY (oferta_id) REFERENCES oferty(id) ON DELETE CASCADE;

ALTER TABLE "public"."oferta_podkategorie" ADD CONSTRAINT "oferta_podkategorie_podkategoria_id_fkey" FOREIGN KEY (podkategoria_id) REFERENCES branza_podkategorie(id) ON DELETE RESTRICT;

ALTER TABLE "public"."oferta_promotions" ADD CONSTRAINT "oferta_promotions_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."oferta_promotions" ADD CONSTRAINT "oferta_promotions_oferta_id_fkey" FOREIGN KEY (oferta_id) REFERENCES oferty(id) ON DELETE CASCADE;

ALTER TABLE "public"."oferta_promotions" ADD CONSTRAINT "oferta_promotions_product_id_fkey" FOREIGN KEY (product_id) REFERENCES monetization_products(id) ON DELETE SET NULL;

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_branza_id_fkey" FOREIGN KEY (branza_id) REFERENCES branze(id) ON DELETE RESTRICT;

ALTER TABLE "public"."oferty" ADD CONSTRAINT "oferty_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE CASCADE;

ALTER TABLE "public"."offer_images" ADD CONSTRAINT "offer_images_offer_id_fkey" FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE CASCADE;

ALTER TABLE "public"."offer_images" ADD CONSTRAINT "offer_images_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE SET NULL;

ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_product_id_fkey" FOREIGN KEY (product_id) REFERENCES monetization_products(id) ON DELETE SET NULL;

ALTER TABLE "public"."payment_transactions" ADD CONSTRAINT "payment_transactions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."portal_events" ADD CONSTRAINT "portal_events_firma_id_fkey" FOREIGN KEY (firma_id) REFERENCES firmy(id) ON DELETE SET NULL;

ALTER TABLE "public"."portal_events" ADD CONSTRAINT "portal_events_oferta_id_fkey" FOREIGN KEY (oferta_id) REFERENCES oferty(id) ON DELETE SET NULL;

ALTER TABLE "public"."portal_events" ADD CONSTRAINT "portal_events_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."rfq_contact_details" ADD CONSTRAINT "rfq_contact_details_rfq_id_fkey" FOREIGN KEY (rfq_id) REFERENCES rfq_inquiries(id) ON DELETE CASCADE;

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_buyer_firma_id_fkey" FOREIGN KEY (buyer_firma_id) REFERENCES firmy(id) ON DELETE SET NULL;

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_buyer_user_id_fkey" FOREIGN KEY (buyer_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."rfq_inquiries" ADD CONSTRAINT "rfq_inquiries_oferta_id_fkey" FOREIGN KEY (oferta_id) REFERENCES oferty(id) ON DELETE CASCADE;

ALTER TABLE "public"."service_requests" ADD CONSTRAINT "service_requests_admin_handled_by_fkey" FOREIGN KEY (admin_handled_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."service_requests" ADD CONSTRAINT "service_requests_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE "public"."service_requests" ADD CONSTRAINT "service_requests_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

CREATE INDEX ad_campaigns_branza_idx ON public.ad_campaigns USING btree (branza_id);

CREATE INDEX ad_campaigns_firma_idx ON public.ad_campaigns USING btree (firma_id);

CREATE INDEX ad_campaigns_status_idx ON public.ad_campaigns USING btree (status, starts_at, ends_at);

CREATE INDEX billing_events_provider_event_idx ON public.billing_events USING btree (provider_event_id);

CREATE INDEX blog_articles_slug_idx ON public.blog_articles USING btree (slug);

CREATE INDEX blog_articles_status_idx ON public.blog_articles USING btree (status, published_at DESC);

CREATE INDEX blog_posts_created_at_desc_idx ON public.blog_posts USING btree (created_at DESC);

CREATE INDEX blog_posts_published_at_desc_idx ON public.blog_posts USING btree (published_at DESC);

CREATE UNIQUE INDEX blog_posts_slug_unique_idx ON public.blog_posts USING btree (slug);

CREATE INDEX blog_posts_status_idx ON public.blog_posts USING btree (status);

CREATE INDEX branza_podkategorie_active_idx ON public.branza_podkategorie USING btree (is_active, display_order);

CREATE INDEX branza_podkategorie_branza_idx ON public.branza_podkategorie USING btree (branza_id);

CREATE INDEX branza_technologie_branza_idx ON public.branza_technologie USING btree (branza_id);

CREATE INDEX branze_active_idx ON public.branze USING btree (is_active, display_order);

CREATE INDEX branze_slug_idx ON public.branze USING btree (slug);

CREATE INDEX capacity_request_interests_company_idx ON public.capacity_request_interests USING btree (company_id, created_at DESC);

CREATE INDEX capacity_request_interests_request_idx ON public.capacity_request_interests USING btree (capacity_request_id, created_at DESC);

CREATE INDEX capacity_requests_branch_service_idx ON public.capacity_requests USING btree (branch, service_type);

CREATE INDEX capacity_requests_company_created_at_idx ON public.capacity_requests USING btree (company_id, created_at DESC);

CREATE INDEX capacity_requests_public_idx ON public.capacity_requests USING btree (status, expires_at, created_at DESC);

CREATE INDEX certyfikaty_active_idx ON public.certyfikaty USING btree (is_active);

CREATE INDEX certyfikaty_slug_idx ON public.certyfikaty USING btree (slug);

CREATE UNIQUE INDEX companies_foreign_tax_id_unique ON public.companies USING btree (country_code, lower(btrim(tax_id))) WHERE ((country_code IS DISTINCT FROM 'PL'::text) AND (tax_id IS NOT NULL));

CREATE INDEX companies_industries_gin_idx ON public.companies USING gin (industries);

CREATE INDEX companies_industry_idx ON public.companies USING btree (industry);

CREATE INDEX companies_location_idx ON public.companies USING btree (location_voivodeship, location_city);

CREATE INDEX companies_service_types_gin_idx ON public.companies USING gin (service_types);

CREATE UNIQUE INDEX companies_slug_unique_idx ON public.companies USING btree (slug) WHERE (slug IS NOT NULL);

CREATE INDEX companies_user_id_idx ON public.companies USING btree (user_id);

CREATE INDEX company_certificates_company_id_idx ON public.company_certificates USING btree (company_id);

CREATE INDEX company_certificates_expires_at_idx ON public.company_certificates USING btree (expires_at) WHERE (expires_at IS NOT NULL);

CREATE INDEX company_certificates_public_idx ON public.company_certificates USING btree (company_id, visibility, verification_status) WHERE (visibility = 'public'::text);

CREATE INDEX company_certificates_verification_status_idx ON public.company_certificates USING btree (verification_status);

CREATE INDEX company_contact_messages_company_id_created_at_idx ON public.company_contact_messages USING btree (company_id, created_at DESC);

CREATE INDEX company_contact_messages_delivery_status_idx ON public.company_contact_messages USING btree (delivery_status);

CREATE INDEX company_contact_messages_email_idx ON public.company_contact_messages USING btree (sender_email, company_id, created_at DESC);

CREATE INDEX company_contact_messages_fingerprint_idx ON public.company_contact_messages USING btree (request_fingerprint, company_id, created_at DESC);

CREATE INDEX idx_company_entitlement_changes_company_created ON public.company_entitlement_changes USING btree (company_id, created_at DESC);

CREATE INDEX idx_company_plan_changes_company_created ON public.company_plan_changes USING btree (company_id, created_at DESC);

CREATE INDEX company_project_images_company_id_idx ON public.company_project_images USING btree (company_id);

CREATE INDEX company_project_images_created_by_idx ON public.company_project_images USING btree (created_by);

CREATE INDEX company_project_images_project_id_idx ON public.company_project_images USING btree (project_id);

CREATE INDEX company_project_images_project_order_idx ON public.company_project_images USING btree (project_id, display_order);

CREATE INDEX company_projects_company_status_idx ON public.company_projects USING btree (company_id, status);

CREATE INDEX company_projects_created_by_idx ON public.company_projects USING btree (created_by);

CREATE INDEX company_projects_public_idx ON public.company_projects USING btree (company_id, published_at DESC) WHERE (status = 'published'::text);

CREATE INDEX company_projects_status_created_idx ON public.company_projects USING btree (status, created_at DESC);

CREATE INDEX contact_messages_created_at_idx ON public.contact_messages USING btree (created_at DESC);

CREATE INDEX contact_messages_new_idx ON public.contact_messages USING btree (created_at DESC) WHERE (status = 'new'::text);

CREATE INDEX firma_adresy_city_lower_idx ON public.firma_adresy USING btree (lower(city));

CREATE INDEX firma_adresy_firma_id_idx ON public.firma_adresy USING btree (firma_id);

CREATE INDEX firma_branze_branza_idx ON public.firma_branze USING btree (branza_id);

CREATE INDEX firma_branze_firma_idx ON public.firma_branze USING btree (firma_id);

CREATE INDEX firma_opinie_collaboration_status_idx ON public.firma_opinie USING btree (collaboration_status);

CREATE INDEX firma_opinie_rating_idx ON public.firma_opinie USING btree (rating);

CREATE INDEX firma_opinie_reviewed_idx ON public.firma_opinie USING btree (reviewed_firma_id);

CREATE INDEX firma_opinie_reviewer_user_idx ON public.firma_opinie USING btree (reviewer_user_id);

CREATE INDEX firma_opinie_status_idx ON public.firma_opinie USING btree (moderation_status, created_at DESC);

CREATE UNIQUE INDEX firma_opinie_unique_general_review ON public.firma_opinie USING btree (reviewed_firma_id, reviewer_user_id) WHERE ((related_oferta_id IS NULL) AND (related_rfq_id IS NULL));

CREATE UNIQUE INDEX firma_opinie_unique_offer_review ON public.firma_opinie USING btree (reviewed_firma_id, reviewer_user_id, related_oferta_id) WHERE (related_oferta_id IS NOT NULL);

CREATE INDEX firma_subscriptions_firma_idx ON public.firma_subscriptions USING btree (firma_id);

CREATE INDEX firma_subscriptions_status_idx ON public.firma_subscriptions USING btree (status, valid_until);

CREATE INDEX firma_verification_requests_firma_idx ON public.firma_verification_requests USING btree (firma_id);

CREATE INDEX firma_verification_requests_status_idx ON public.firma_verification_requests USING btree (status, created_at DESC);

CREATE INDEX firma_weryfikacje_firma_id_idx ON public.firma_weryfikacje USING btree (firma_id);

CREATE INDEX firma_weryfikacje_nip_idx ON public.firma_weryfikacje USING btree (nip);

CREATE INDEX firmy_city_lower_idx ON public.firmy USING btree (lower(city));

CREATE INDEX firmy_krs_idx ON public.firmy USING btree (krs);

CREATE INDEX firmy_nazwa_trgm_idx ON public.firmy USING gin (nazwa gin_trgm_ops);

CREATE INDEX firmy_nip_idx ON public.firmy USING btree (nip);

CREATE INDEX firmy_plan_idx ON public.firmy USING btree (current_plan_code);

CREATE INDEX firmy_province_idx ON public.firmy USING btree (province);

CREATE INDEX firmy_rating_avg_idx ON public.firmy USING btree (rating_avg DESC);

CREATE INDEX firmy_regon_idx ON public.firmy USING btree (regon);

CREATE INDEX firmy_search_vector_idx ON public.firmy USING gin (search_vector);

CREATE INDEX firmy_slug_idx ON public.firmy USING btree (slug);

CREATE INDEX firmy_user_id_idx ON public.firmy USING btree (user_id);

CREATE INDEX firmy_verification_status_idx ON public.firmy USING btree (verification_status);

CREATE INDEX firmy_verified_idx ON public.firmy USING btree (is_verified);

CREATE INDEX inquiries_company_id_created_at_idx ON public.inquiries USING btree (company_id, created_at DESC);

CREATE INDEX inquiries_company_lead_status_created_at_idx ON public.inquiries USING btree (company_id, lead_status, created_at DESC);

CREATE INDEX inquiries_company_unread_idx ON public.inquiries USING btree (company_id, created_at DESC) WHERE (recipient_read_at IS NULL);

CREATE INDEX inquiries_offer_id_idx ON public.inquiries USING btree (offer_id);

CREATE INDEX inquiries_sender_id_idx ON public.inquiries USING btree (sender_id);

CREATE INDEX inquiries_status_idx ON public.inquiries USING btree (status);

CREATE INDEX inquiry_attachments_company_id_idx ON public.inquiry_attachments USING btree (company_id);

CREATE INDEX inquiry_attachments_inquiry_id_idx ON public.inquiry_attachments USING btree (inquiry_id);

CREATE UNIQUE INDEX inquiry_attachments_storage_path_unique_idx ON public.inquiry_attachments USING btree (storage_path);

CREATE INDEX lead_unlocks_firma_idx ON public.lead_unlocks USING btree (firma_id);

CREATE INDEX lead_unlocks_rfq_idx ON public.lead_unlocks USING btree (rfq_id);

CREATE INDEX monetization_products_code_idx ON public.monetization_products USING btree (code);

CREATE INDEX monetization_products_type_idx ON public.monetization_products USING btree (product_type, is_active);

CREATE INDEX oferta_certyfikaty_certyfikat_idx ON public.oferta_certyfikaty USING btree (certyfikat_id);

CREATE INDEX oferta_certyfikaty_oferta_idx ON public.oferta_certyfikaty USING btree (oferta_id);

CREATE INDEX oferta_podkategorie_oferta_idx ON public.oferta_podkategorie USING btree (oferta_id);

CREATE INDEX oferta_podkategorie_podkategoria_idx ON public.oferta_podkategorie USING btree (podkategoria_id);

CREATE INDEX oferta_promotions_active_idx ON public.oferta_promotions USING btree (status, payment_status, starts_at, ends_at);

CREATE INDEX oferta_promotions_oferta_idx ON public.oferta_promotions USING btree (oferta_id);

CREATE INDEX oferty_branza_id_idx ON public.oferty USING btree (branza_id);

CREATE INDEX oferty_city_lower_idx ON public.oferty USING btree (lower(city));

CREATE INDEX oferty_created_at_idx ON public.oferty USING btree (created_at DESC);

CREATE INDEX oferty_custom_certifications_gin_idx ON public.oferty USING gin (custom_certifications);

CREATE INDEX oferty_equipment_gin_idx ON public.oferty USING gin (equipment);

CREATE INDEX oferty_featured_idx ON public.oferty USING btree (is_featured, featured_until);

CREATE INDEX oferty_firma_id_idx ON public.oferty USING btree (firma_id);

CREATE INDEX oferty_province_idx ON public.oferty USING btree (province);

CREATE INDEX oferty_search_vector_idx ON public.oferty USING gin (search_vector);

CREATE INDEX oferty_slug_idx ON public.oferty USING btree (slug);

CREATE INDEX oferty_status_idx ON public.oferty USING btree (moderation_status, status_display, valid_until);

CREATE INDEX oferty_title_trgm_idx ON public.oferty USING gin (title gin_trgm_ops);

CREATE INDEX offer_images_offer_id_idx ON public.offer_images USING btree (offer_id);

CREATE UNIQUE INDEX offer_images_path_unique_idx ON public.offer_images USING btree (path);

CREATE INDEX offer_images_sort_order_idx ON public.offer_images USING btree (sort_order);

CREATE INDEX offer_images_user_id_idx ON public.offer_images USING btree (user_id);

CREATE INDEX idx_offers_company_status_free_plan ON public.offers USING btree (company_id, status) WHERE (status = ANY (ARRAY['pending'::offer_status, 'active'::offer_status]));

CREATE INDEX idx_offers_company_status_plan ON public.offers USING btree (company_id, status) WHERE (status = ANY (ARRAY['pending'::offer_status, 'active'::offer_status]));

CREATE INDEX offers_branch_idx ON public.offers USING btree (branch);

CREATE INDEX offers_company_id_idx ON public.offers USING btree (company_id);

CREATE INDEX offers_featured_idx ON public.offers USING btree (is_featured, featured_until, featured_priority);

CREATE INDEX offers_service_type_idx ON public.offers USING btree (service_type);

CREATE INDEX offers_status_idx ON public.offers USING btree (status);

CREATE INDEX payment_transactions_firma_idx ON public.payment_transactions USING btree (firma_id);

CREATE INDEX payment_transactions_status_idx ON public.payment_transactions USING btree (status, created_at DESC);

CREATE INDEX portal_events_oferta_idx ON public.portal_events USING btree (oferta_id);

CREATE INDEX portal_events_type_idx ON public.portal_events USING btree (event_type, created_at DESC);

CREATE INDEX profiles_role_idx ON public.profiles USING btree (role);

CREATE INDEX rfq_inquiries_buyer_user_idx ON public.rfq_inquiries USING btree (buyer_user_id);

CREATE INDEX rfq_inquiries_oferta_idx ON public.rfq_inquiries USING btree (oferta_id);

CREATE INDEX rfq_inquiries_status_idx ON public.rfq_inquiries USING btree (status, created_at DESC);

CREATE INDEX service_requests_admin_handled_at_idx ON public.service_requests USING btree (admin_handled_at DESC) WHERE (admin_handled_at IS NOT NULL);

CREATE INDEX subscription_plans_active_idx ON public.subscription_plans USING btree (is_active, display_order);

CREATE INDEX subscription_plans_code_idx ON public.subscription_plans USING btree (code);

CREATE POLICY "ad_campaigns_admin_all" ON "public"."ad_campaigns" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "ad_campaigns_owner_read" ON "public"."ad_campaigns" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = ad_campaigns.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "ad_campaigns_public_read_active" ON "public"."ad_campaigns" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((status = 'active'::wm_ad_status) AND (payment_status = ANY (ARRAY['paid'::wm_payment_status, 'not_required'::wm_payment_status])) AND ((starts_at IS NULL) OR (starts_at <= now())) AND ((ends_at IS NULL) OR (ends_at >= now()))));

CREATE POLICY "auth_profile_errors_admin_select" ON "public"."auth_profile_errors" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "billing_events_admin_all" ON "public"."billing_events" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "blog_articles_admin_all" ON "public"."blog_articles" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "blog_articles_public_read_published" ON "public"."blog_articles" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((status = 'published'::wm_article_status) AND (published_at <= now())));

CREATE POLICY "blog_posts_admin_all" ON "public"."blog_posts" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "blog_posts_public_select_published" ON "public"."blog_posts" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((status = 'published'::text));

CREATE POLICY "branza_certyfikaty_admin_all" ON "public"."branza_certyfikaty" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "branza_certyfikaty_public_read" ON "public"."branza_certyfikaty" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);

CREATE POLICY "branza_podkategorie_admin_all" ON "public"."branza_podkategorie" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "branza_podkategorie_public_read_active" ON "public"."branza_podkategorie" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "branza_technologie_admin_all" ON "public"."branza_technologie" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "branza_technologie_public_read_active" ON "public"."branza_technologie" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "branze_admin_all" ON "public"."branze" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "branze_public_read_active" ON "public"."branze" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "capacity_request_interests_admin_all" ON "public"."capacity_request_interests" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "capacity_request_interests_owner_insert" ON "public"."capacity_request_interests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((auth.uid() = user_id) AND user_owns_company(company_id)));

CREATE POLICY "capacity_request_interests_owner_select" ON "public"."capacity_request_interests" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "capacity_requests_admin_all" ON "public"."capacity_requests" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "capacity_requests_owner_insert" ON "public"."capacity_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((user_owns_company(company_id) AND (status = 'pending'::text) AND (contact_visibility = 'hidden'::text) AND (is_featured = false)));

CREATE POLICY "capacity_requests_owner_select" ON "public"."capacity_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "capacity_requests_owner_update" ON "public"."capacity_requests" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((user_owns_company(company_id) AND (status = ANY (ARRAY['draft'::text, 'pending'::text, 'active'::text])))) WITH CHECK ((user_owns_company(company_id) AND (status = ANY (ARRAY['draft'::text, 'pending'::text, 'archived'::text])) AND (contact_visibility = 'hidden'::text)));

CREATE POLICY "capacity_requests_public_select_active" ON "public"."capacity_requests" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((status = 'active'::text) AND (expires_at > now())));

CREATE POLICY "certyfikaty_admin_all" ON "public"."certyfikaty" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "certyfikaty_public_read_active" ON "public"."certyfikaty" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "companies_admin_all" ON "public"."companies" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "companies_owner_delete" ON "public"."companies" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((auth.uid() = user_id));

CREATE POLICY "companies_owner_insert" ON "public"."companies" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "companies_owner_update" ON "public"."companies" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "companies_public_select" ON "public"."companies" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);

CREATE POLICY "Admins can delete all certificates" ON "public"."company_certificates" AS PERMISSIVE FOR DELETE TO PUBLIC USING (is_admin());

CREATE POLICY "Admins can insert any certificates" ON "public"."company_certificates" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK (is_admin());

CREATE POLICY "Admins can update all certificates" ON "public"."company_certificates" AS PERMISSIVE FOR UPDATE TO PUBLIC USING (is_admin());

CREATE POLICY "Admins can view all certificates" ON "public"."company_certificates" AS PERMISSIVE FOR SELECT TO PUBLIC USING (is_admin());

CREATE POLICY "Company owners can delete their certificates" ON "public"."company_certificates" AS PERMISSIVE FOR DELETE TO PUBLIC USING (user_owns_company(company_id));

CREATE POLICY "Company owners can insert certificates" ON "public"."company_certificates" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK (user_owns_company(company_id));

CREATE POLICY "Company owners can update their certificates" ON "public"."company_certificates" AS PERMISSIVE FOR UPDATE TO PUBLIC USING (user_owns_company(company_id));

CREATE POLICY "Company owners can view their certificates" ON "public"."company_certificates" AS PERMISSIVE FOR SELECT TO PUBLIC USING (user_owns_company(company_id));

CREATE POLICY "Public can view public, approved certificates" ON "public"."company_certificates" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((visibility = 'public'::text) AND (verification_status <> 'rejected'::text)));

CREATE POLICY "company_contact_messages_admin_select" ON "public"."company_contact_messages" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "company_contact_settings_admin_delete" ON "public"."company_contact_settings" AS PERMISSIVE FOR DELETE TO "authenticated" USING (is_admin());

CREATE POLICY "company_contact_settings_owner_insert" ON "public"."company_contact_settings" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((user_owns_company(company_id) OR is_admin()));

CREATE POLICY "company_contact_settings_owner_select" ON "public"."company_contact_settings" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((user_owns_company(company_id) OR is_admin()));

CREATE POLICY "company_contact_settings_owner_update" ON "public"."company_contact_settings" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((user_owns_company(company_id) OR is_admin())) WITH CHECK ((user_owns_company(company_id) OR is_admin()));

CREATE POLICY "Admin can view entitlement changes" ON "public"."company_entitlement_changes" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "Admin can view plan changes" ON "public"."company_plan_changes" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "company_project_images_admin_all" ON "public"."company_project_images" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "company_project_images_owner_delete" ON "public"."company_project_images" AS PERMISSIVE FOR DELETE TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "company_project_images_owner_insert" ON "public"."company_project_images" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((user_owns_company(company_id) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = company_project_images.project_id) AND (cp.company_id = company_project_images.company_id))))));

CREATE POLICY "company_project_images_owner_select" ON "public"."company_project_images" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "company_project_images_owner_update" ON "public"."company_project_images" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (user_owns_company(company_id)) WITH CHECK ((user_owns_company(company_id) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = company_project_images.project_id) AND (cp.company_id = company_project_images.company_id))))));

CREATE POLICY "company_project_images_public_select_published" ON "public"."company_project_images" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((EXISTS ( SELECT 1
   FROM (company_projects cp
     JOIN companies c ON ((c.id = cp.company_id)))
  WHERE ((cp.id = company_project_images.project_id) AND (cp.company_id = company_project_images.company_id) AND (cp.status = 'published'::text) AND (c.is_verified = true)))));

CREATE POLICY "company_projects_admin_all" ON "public"."company_projects" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "company_projects_owner_insert" ON "public"."company_projects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (user_owns_company(company_id));

CREATE POLICY "company_projects_owner_select" ON "public"."company_projects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "company_projects_owner_update" ON "public"."company_projects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (user_owns_company(company_id)) WITH CHECK (user_owns_company(company_id));

CREATE POLICY "company_projects_public_select_published" ON "public"."company_projects" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((status = 'published'::text) AND (EXISTS ( SELECT 1
   FROM companies c
  WHERE ((c.id = company_projects.company_id) AND (c.is_verified = true))))));

CREATE POLICY "Admins can insert verification reviews" ON "public"."company_verification_reviews" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK (is_admin());

CREATE POLICY "Admins can view verification reviews" ON "public"."company_verification_reviews" AS PERMISSIVE FOR SELECT TO PUBLIC USING (is_admin());

CREATE POLICY "contact_messages_admin_select" ON "public"."contact_messages" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "contact_messages_admin_update" ON "public"."contact_messages" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "contact_messages_public_insert" ON "public"."contact_messages" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((status = 'new'::text) AND (read_at IS NULL) AND (handled_at IS NULL)));

CREATE POLICY "firma_adresy_admin_all" ON "public"."firma_adresy" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_adresy_owner_all" ON "public"."firma_adresy" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_adresy.firma_id) AND (f.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_adresy.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "firma_adresy_public_read_marked_public" ON "public"."firma_adresy" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((is_public = true) AND (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_adresy.firma_id) AND (f.is_verified = true))))));

CREATE POLICY "firma_branze_admin_all" ON "public"."firma_branze" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_branze_owner_all" ON "public"."firma_branze" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_branze.firma_id) AND (f.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_branze.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "firma_branze_public_read_verified_company" ON "public"."firma_branze" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_branze.firma_id) AND (f.is_verified = true)))));

CREATE POLICY "firma_opinie_admin_all" ON "public"."firma_opinie" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_opinie_author_delete_pending" ON "public"."firma_opinie" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((reviewer_user_id = auth.uid()) AND (moderation_status = 'pending'::wm_moderation_status)));

CREATE POLICY "firma_opinie_author_insert" ON "public"."firma_opinie" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((reviewer_user_id = auth.uid()) AND (NOT (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_opinie.reviewed_firma_id) AND (f.user_id = auth.uid())))))));

CREATE POLICY "firma_opinie_author_read" ON "public"."firma_opinie" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((reviewer_user_id = auth.uid()));

CREATE POLICY "firma_opinie_author_update_pending" ON "public"."firma_opinie" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((reviewer_user_id = auth.uid()) AND (moderation_status = 'pending'::wm_moderation_status))) WITH CHECK (((reviewer_user_id = auth.uid()) AND (moderation_status = 'pending'::wm_moderation_status)));

CREATE POLICY "firma_opinie_public_read_published" ON "public"."firma_opinie" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((moderation_status = 'published'::wm_moderation_status) AND (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_opinie.reviewed_firma_id) AND (f.is_verified = true))))));

CREATE POLICY "firma_subscriptions_admin_all" ON "public"."firma_subscriptions" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_subscriptions_owner_read" ON "public"."firma_subscriptions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_subscriptions.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "firma_verification_requests_admin_all" ON "public"."firma_verification_requests" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_verification_requests_owner_insert" ON "public"."firma_verification_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((requested_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_verification_requests.firma_id) AND (f.user_id = auth.uid()))))));

CREATE POLICY "firma_verification_requests_owner_read" ON "public"."firma_verification_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_verification_requests.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "firma_weryfikacje_admin_all" ON "public"."firma_weryfikacje" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firma_weryfikacje_owner_read" ON "public"."firma_weryfikacje" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = firma_weryfikacje.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "firmy_admin_all" ON "public"."firmy" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "firmy_owner_insert" ON "public"."firmy" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((user_id = auth.uid()));

CREATE POLICY "firmy_owner_read" ON "public"."firmy" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((user_id = auth.uid()));

CREATE POLICY "firmy_owner_update" ON "public"."firmy" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));

CREATE POLICY "firmy_public_read_verified" ON "public"."firmy" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_verified = true));

CREATE POLICY "inquiries_admin_all" ON "public"."inquiries" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "inquiries_company_owner_select" ON "public"."inquiries" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "inquiries_company_owner_update" ON "public"."inquiries" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (user_owns_company(company_id)) WITH CHECK (user_owns_company(company_id));

CREATE POLICY "inquiries_safe_insert_with_sender" ON "public"."inquiries" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((((auth.uid() IS NULL) AND (sender_id IS NULL)) OR ((auth.uid() IS NOT NULL) AND (sender_id = auth.uid()))) AND (EXISTS ( SELECT 1
   FROM offers
  WHERE ((offers.id = inquiries.offer_id) AND (offers.company_id = inquiries.company_id) AND (offers.status = 'active'::offer_status))))));

CREATE POLICY "inquiries_sender_select_own" ON "public"."inquiries" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((sender_id = auth.uid()));

CREATE POLICY "inquiry_attachments_admin_select" ON "public"."inquiry_attachments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_admin());

CREATE POLICY "inquiry_attachments_owner_select" ON "public"."inquiry_attachments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "inquiry_attachments_public_insert" ON "public"."inquiry_attachments" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((storage_bucket = 'inquiry-attachments'::text) AND (inquiry_id IS NOT NULL) AND (storage_path ~~ (('inquiries/'::text || (inquiry_id)::text) || '/%'::text)) AND (EXISTS ( SELECT 1
   FROM inquiries i
  WHERE ((i.id = inquiry_attachments.inquiry_id) AND (i.company_id = inquiry_attachments.company_id) AND ((i.offer_id = inquiry_attachments.offer_id) OR (inquiry_attachments.offer_id IS NULL)))))));

CREATE POLICY "lead_unlocks_admin_all" ON "public"."lead_unlocks" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "lead_unlocks_vendor_read" ON "public"."lead_unlocks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = lead_unlocks.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "monetization_products_admin_all" ON "public"."monetization_products" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "monetization_products_public_read_active" ON "public"."monetization_products" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "newsletter_subscribers_admin_all" ON "public"."newsletter_subscribers" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "newsletter_subscribers_public_insert" ON "public"."newsletter_subscribers" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK ((consent_marketing = true));

CREATE POLICY "oferta_certyfikaty_admin_all" ON "public"."oferta_certyfikaty" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "oferta_certyfikaty_owner_all" ON "public"."oferta_certyfikaty" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_certyfikaty.oferta_id) AND (f.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_certyfikaty.oferta_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferta_certyfikaty_public_read_published_offer" ON "public"."oferta_certyfikaty" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_certyfikaty.oferta_id) AND (o.moderation_status = 'published'::wm_moderation_status) AND (o.status_display = 'aktywna'::wm_offer_status_display) AND (o.valid_until >= CURRENT_DATE) AND (f.is_verified = true)))));

CREATE POLICY "oferta_podkategorie_admin_all" ON "public"."oferta_podkategorie" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "oferta_podkategorie_owner_all" ON "public"."oferta_podkategorie" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_podkategorie.oferta_id) AND (f.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_podkategorie.oferta_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferta_podkategorie_public_read_published_offer" ON "public"."oferta_podkategorie" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_podkategorie.oferta_id) AND (o.moderation_status = 'published'::wm_moderation_status) AND (o.status_display = 'aktywna'::wm_offer_status_display) AND (o.valid_until >= CURRENT_DATE) AND (f.is_verified = true)))));

CREATE POLICY "oferta_promotions_admin_all" ON "public"."oferta_promotions" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "oferta_promotions_owner_read" ON "public"."oferta_promotions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = oferta_promotions.oferta_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferty_admin_all" ON "public"."oferty" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "oferty_owner_insert" ON "public"."oferty" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = oferty.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferty_owner_read" ON "public"."oferty" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = oferty.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferty_owner_update" ON "public"."oferty" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = oferty.firma_id) AND (f.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = oferty.firma_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "oferty_public_read_published" ON "public"."oferty" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((moderation_status = 'published'::wm_moderation_status) AND (status_display = 'aktywna'::wm_offer_status_display) AND (valid_until >= CURRENT_DATE) AND (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = oferty.firma_id) AND (f.is_verified = true))))));

CREATE POLICY "offer_images_admin_all" ON "public"."offer_images" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "offer_images_owner_delete" ON "public"."offer_images" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((user_id = auth.uid()) AND user_owns_offer(offer_id)));

CREATE POLICY "offer_images_owner_insert" ON "public"."offer_images" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((user_id = auth.uid()) AND user_owns_offer(offer_id)));

CREATE POLICY "offer_images_owner_select" ON "public"."offer_images" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_offer(offer_id));

CREATE POLICY "offer_images_owner_update" ON "public"."offer_images" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((user_id = auth.uid()) AND user_owns_offer(offer_id))) WITH CHECK (((user_id = auth.uid()) AND user_owns_offer(offer_id)));

CREATE POLICY "offer_images_public_select_active" ON "public"."offer_images" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((EXISTS ( SELECT 1
   FROM offers
  WHERE ((offers.id = offer_images.offer_id) AND (offers.status = 'active'::offer_status)))));

CREATE POLICY "offers_admin_all" ON "public"."offers" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "offers_owner_delete" ON "public"."offers" AS PERMISSIVE FOR DELETE TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "offers_owner_insert" ON "public"."offers" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (user_owns_company(company_id));

CREATE POLICY "offers_owner_select" ON "public"."offers" AS PERMISSIVE FOR SELECT TO "authenticated" USING (user_owns_company(company_id));

CREATE POLICY "offers_owner_update" ON "public"."offers" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (user_owns_company(company_id)) WITH CHECK (user_owns_company(company_id));

CREATE POLICY "offers_public_select_active" ON "public"."offers" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((status = 'active'::offer_status));

CREATE POLICY "payment_transactions_admin_all" ON "public"."payment_transactions" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "payment_transactions_owner_read" ON "public"."payment_transactions" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM firmy f
  WHERE ((f.id = payment_transactions.firma_id) AND (f.user_id = auth.uid()))))));

CREATE POLICY "Admins can delete plan config" ON "public"."plan_config" AS PERMISSIVE FOR DELETE TO "authenticated" USING (is_admin());

CREATE POLICY "Admins can insert plan config" ON "public"."plan_config" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (is_admin());

CREATE POLICY "Admins can update plan config" ON "public"."plan_config" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "Anon and authenticated can view plan config" ON "public"."plan_config" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);

CREATE POLICY "portal_events_admin_all" ON "public"."portal_events" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "portal_events_owner_insert" ON "public"."portal_events" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (true);

CREATE POLICY "profiles_admin_all" ON "public"."profiles" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "profiles_owner_insert" ON "public"."profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((auth.uid() = id));

CREATE POLICY "profiles_owner_read" ON "public"."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((id = auth.uid()));

CREATE POLICY "profiles_owner_update" ON "public"."profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id));

CREATE POLICY "profiles_public_select" ON "public"."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((auth.uid() = id) OR is_admin()));

CREATE POLICY "rfq_contact_details_admin_all" ON "public"."rfq_contact_details" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "rfq_contact_details_buyer_insert" ON "public"."rfq_contact_details" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM rfq_inquiries r
  WHERE ((r.id = rfq_contact_details.rfq_id) AND (r.buyer_user_id = auth.uid())))));

CREATE POLICY "rfq_contact_details_buyer_read" ON "public"."rfq_contact_details" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM rfq_inquiries r
  WHERE ((r.id = rfq_contact_details.rfq_id) AND (r.buyer_user_id = auth.uid())))));

CREATE POLICY "rfq_contact_details_vendor_read_unlocked" ON "public"."rfq_contact_details" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (((rfq_inquiries r
     JOIN oferty o ON ((o.id = r.oferta_id)))
     JOIN firmy f ON ((f.id = o.firma_id)))
     JOIN lead_unlocks lu ON (((lu.rfq_id = r.id) AND (lu.firma_id = f.id))))
  WHERE ((r.id = rfq_contact_details.rfq_id) AND (f.user_id = auth.uid()) AND (lu.unlocked_at IS NOT NULL) AND (lu.payment_status = ANY (ARRAY['paid'::wm_payment_status, 'not_required'::wm_payment_status]))))));

CREATE POLICY "rfq_inquiries_admin_all" ON "public"."rfq_inquiries" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "rfq_inquiries_buyer_insert" ON "public"."rfq_inquiries" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((buyer_user_id = auth.uid()));

CREATE POLICY "rfq_inquiries_buyer_read" ON "public"."rfq_inquiries" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((buyer_user_id = auth.uid()));

CREATE POLICY "rfq_inquiries_vendor_read" ON "public"."rfq_inquiries" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (oferty o
     JOIN firmy f ON ((f.id = o.firma_id)))
  WHERE ((o.id = rfq_inquiries.oferta_id) AND (f.user_id = auth.uid())))));

CREATE POLICY "service_requests_admin_all" ON "public"."service_requests" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "service_requests_owner_insert" ON "public"."service_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "service_requests_owner_select" ON "public"."service_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((auth.uid() = user_id));

CREATE POLICY "subscription_plans_admin_all" ON "public"."subscription_plans" AS PERMISSIVE FOR ALL TO "authenticated" USING (is_app_admin()) WITH CHECK (is_app_admin());

CREATE POLICY "subscription_plans_public_read_active" ON "public"."subscription_plans" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((is_active = true));

CREATE POLICY "blog_images_admin_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'blog-images'::text) AND is_admin()));

CREATE POLICY "blog_images_admin_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'blog-images'::text) AND is_admin()));

CREATE POLICY "blog_images_admin_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'blog-images'::text) AND is_admin())) WITH CHECK (((bucket_id = 'blog-images'::text) AND is_admin()));

CREATE POLICY "blog_images_public_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((bucket_id = 'blog-images'::text));

CREATE POLICY "company_certificates_private_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'company-certificates-private'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_private_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'company-certificates-private'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_private_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'company-certificates-private'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_private_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'company-certificates-private'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin()))) WITH CHECK (((bucket_id = 'company-certificates-private'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_public_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'company-certificates-public'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_public_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'company-certificates-public'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_certificates_public_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((bucket_id = 'company-certificates-public'::text));

CREATE POLICY "company_certificates_public_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'company-certificates-public'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin()))) WITH CHECK (((bucket_id = 'company-certificates-public'::text) AND (user_owns_company(storage_certificate_company_id_from_path(name)) OR is_admin())));

CREATE POLICY "company_presentations_admin_all" ON "storage"."objects" AS PERMISSIVE FOR ALL TO "authenticated" USING (((bucket_id = 'company-presentations'::text) AND is_admin())) WITH CHECK (((bucket_id = 'company-presentations'::text) AND is_admin()));

CREATE POLICY "company_presentations_owner_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'company-presentations'::text) AND user_owns_company(storage_company_id_from_path(name))));

CREATE POLICY "company_presentations_owner_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'company-presentations'::text) AND user_owns_company(storage_company_id_from_path(name))));

CREATE POLICY "company_presentations_owner_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'company-presentations'::text) AND user_owns_company(storage_company_id_from_path(name))));

CREATE POLICY "company_presentations_owner_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'company-presentations'::text) AND user_owns_company(storage_company_id_from_path(name)))) WITH CHECK (((bucket_id = 'company-presentations'::text) AND user_owns_company(storage_company_id_from_path(name))));

CREATE POLICY "company_project_images_storage_owner_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'company-project-images'::text) AND (is_admin() OR user_owns_company(storage_project_company_id_from_path(name))) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = storage_project_id_from_path(objects.name)) AND (cp.company_id = storage_project_company_id_from_path(objects.name)))))));

CREATE POLICY "company_project_images_storage_owner_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'company-project-images'::text) AND (is_admin() OR user_owns_company(storage_project_company_id_from_path(name))) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = storage_project_id_from_path(objects.name)) AND (cp.company_id = storage_project_company_id_from_path(objects.name)))))));

CREATE POLICY "company_project_images_storage_owner_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'company-project-images'::text) AND (is_admin() OR user_owns_company(storage_project_company_id_from_path(name))) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = storage_project_id_from_path(objects.name)) AND (cp.company_id = storage_project_company_id_from_path(objects.name))))))) WITH CHECK (((bucket_id = 'company-project-images'::text) AND (is_admin() OR user_owns_company(storage_project_company_id_from_path(name))) AND (EXISTS ( SELECT 1
   FROM company_projects cp
  WHERE ((cp.id = storage_project_id_from_path(objects.name)) AND (cp.company_id = storage_project_company_id_from_path(objects.name)))))));

CREATE POLICY "company_project_images_storage_public_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((bucket_id = 'company-project-images'::text) AND (EXISTS ( SELECT 1
   FROM (company_projects cp
     JOIN companies c ON ((c.id = cp.company_id)))
  WHERE ((cp.id = storage_project_id_from_path(c.name)) AND (cp.company_id = storage_project_company_id_from_path(c.name)) AND (cp.status = 'published'::text) AND (c.is_verified = true))))));

CREATE POLICY "inquiry_attachments_storage_admin_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'inquiry-attachments'::text) AND is_admin()));

CREATE POLICY "inquiry_attachments_storage_owner_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'inquiry-attachments'::text) AND user_owns_inquiry(storage_inquiry_id_from_path(name))));

CREATE POLICY "inquiry_attachments_storage_public_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((bucket_id = 'inquiry-attachments'::text) AND (storage_inquiry_id_from_path(name) IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM inquiries i
  WHERE (i.id = storage_inquiry_id_from_path(objects.name))))));

CREATE POLICY "offer_images_storage_owner_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'offer-images'::text) AND (storage_offer_image_user_id_from_path(name) = auth.uid()) AND user_owns_offer(storage_offer_image_offer_id_from_path(name))));

CREATE POLICY "offer_images_storage_owner_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'offer-images'::text) AND (storage_offer_image_user_id_from_path(name) = auth.uid()) AND user_owns_offer(storage_offer_image_offer_id_from_path(name))));

CREATE POLICY "offer_images_storage_owner_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'offer-images'::text) AND (storage_offer_image_user_id_from_path(name) = auth.uid()) AND user_owns_offer(storage_offer_image_offer_id_from_path(name)))) WITH CHECK (((bucket_id = 'offer-images'::text) AND (storage_offer_image_user_id_from_path(name) = auth.uid()) AND user_owns_offer(storage_offer_image_offer_id_from_path(name))));

CREATE POLICY "offer_images_storage_public_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((bucket_id = 'offer-images'::text));

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

CREATE TRIGGER set_ad_campaigns_updated_at BEFORE UPDATE ON public.ad_campaigns FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_blog_articles_updated_at BEFORE UPDATE ON public.blog_articles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_blog_posts_updated_at BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_branza_podkategorie_updated_at BEFORE UPDATE ON public.branza_podkategorie FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_branza_technologie_updated_at BEFORE UPDATE ON public.branza_technologie FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_branze_updated_at BEFORE UPDATE ON public.branze FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER refresh_capacity_request_interest_count_trigger AFTER INSERT OR DELETE OR UPDATE ON public.capacity_request_interests FOR EACH ROW EXECUTE FUNCTION refresh_capacity_request_interest_count();

CREATE TRIGGER set_capacity_request_interests_updated_at BEFORE UPDATE ON public.capacity_request_interests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER validate_capacity_request_interest_trigger BEFORE INSERT OR UPDATE ON public.capacity_request_interests FOR EACH ROW EXECUTE FUNCTION validate_capacity_request_interest();

CREATE TRIGGER prevent_capacity_request_self_publish_trigger BEFORE INSERT OR UPDATE ON public.capacity_requests FOR EACH ROW EXECUTE FUNCTION prevent_capacity_request_self_publish();

CREATE TRIGGER set_capacity_requests_updated_at BEFORE UPDATE ON public.capacity_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_certyfikaty_updated_at BEFORE UPDATE ON public.certyfikaty FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER prevent_company_self_verification_trigger BEFORE INSERT OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION prevent_company_self_verification();

CREATE TRIGGER set_companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER check_company_certificates_visibility_change BEFORE UPDATE ON public.company_certificates FOR EACH ROW EXECUTE FUNCTION prevent_company_certificates_visibility_change();

CREATE TRIGGER enforce_company_certificates_admin_fields BEFORE INSERT OR UPDATE ON public.company_certificates FOR EACH ROW EXECUTE FUNCTION protect_company_certificates_admin_fields();

CREATE TRIGGER enforce_company_certificates_consistency BEFORE INSERT OR UPDATE ON public.company_certificates FOR EACH ROW EXECUTE FUNCTION validate_company_certificates_consistency();

CREATE TRIGGER set_company_certificates_updated_at BEFORE UPDATE ON public.company_certificates FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_company_contact_messages_updated_at BEFORE UPDATE ON public.company_contact_messages FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_company_contact_settings_updated_at BEFORE UPDATE ON public.company_contact_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER enforce_company_project_image_consistency BEFORE INSERT OR UPDATE ON public.company_project_images FOR EACH ROW EXECUTE FUNCTION validate_company_project_image_consistency();

CREATE TRIGGER prevent_company_project_images_self_publish_trigger AFTER INSERT OR DELETE OR UPDATE ON public.company_project_images FOR EACH ROW EXECUTE FUNCTION prevent_company_project_images_self_publish();

CREATE TRIGGER prevent_company_project_self_publish_trigger BEFORE INSERT OR UPDATE ON public.company_projects FOR EACH ROW EXECUTE FUNCTION prevent_company_project_self_publish();

CREATE TRIGGER set_company_projects_updated_at BEFORE UPDATE ON public.company_projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_firma_adresy_updated_at BEFORE UPDATE ON public.firma_adresy FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER firma_opinie_rating_recalc_trigger AFTER INSERT OR DELETE OR UPDATE ON public.firma_opinie FOR EACH ROW EXECUTE FUNCTION handle_firma_opinie_rating_recalc();

CREATE TRIGGER protect_firma_opinie_admin_fields_trigger BEFORE INSERT OR UPDATE ON public.firma_opinie FOR EACH ROW EXECUTE FUNCTION protect_firma_opinie_admin_fields();

CREATE TRIGGER set_firma_opinie_updated_at BEFORE UPDATE ON public.firma_opinie FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_firma_subscriptions_updated_at BEFORE UPDATE ON public.firma_subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER protect_firma_verification_requests_fields_trigger BEFORE INSERT OR UPDATE ON public.firma_verification_requests FOR EACH ROW EXECUTE FUNCTION protect_firma_verification_requests_fields();

CREATE TRIGGER set_firma_verification_requests_updated_at BEFORE UPDATE ON public.firma_verification_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER protect_firmy_admin_fields_trigger BEFORE INSERT OR UPDATE ON public.firmy FOR EACH ROW EXECUTE FUNCTION protect_firmy_admin_fields();

CREATE TRIGGER set_firmy_updated_at BEFORE UPDATE ON public.firmy FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER update_firmy_search_vector_trigger BEFORE INSERT OR UPDATE OF nazwa, description, city, nip, regon, krs ON public.firmy FOR EACH ROW EXECUTE FUNCTION update_firmy_search_vector();

CREATE TRIGGER protect_inquiry_fields_trigger BEFORE UPDATE ON public.inquiries FOR EACH ROW EXECUTE FUNCTION protect_inquiry_fields();

CREATE TRIGGER set_inquiries_updated_at BEFORE UPDATE ON public.inquiries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_monetization_products_updated_at BEFORE UPDATE ON public.monetization_products FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER oferta_promotions_refresh_trigger AFTER INSERT OR DELETE OR UPDATE ON public.oferta_promotions FOR EACH ROW EXECUTE FUNCTION handle_offer_promotion_change();

CREATE TRIGGER set_oferta_promotions_updated_at BEFORE UPDATE ON public.oferta_promotions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER protect_oferty_admin_fields_trigger BEFORE INSERT OR UPDATE ON public.oferty FOR EACH ROW EXECUTE FUNCTION protect_oferty_admin_fields();

CREATE TRIGGER set_oferty_updated_at BEFORE UPDATE ON public.oferty FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER update_oferty_search_vector_trigger BEFORE INSERT OR UPDATE OF title, description, city, equipment, custom_certifications ON public.oferty FOR EACH ROW EXECUTE FUNCTION update_oferty_search_vector();

CREATE TRIGGER tr_offer_images_moderation AFTER INSERT OR DELETE OR UPDATE ON public.offer_images FOR EACH ROW EXECUTE FUNCTION prevent_offer_images_self_publish();

CREATE TRIGGER prevent_offer_status_self_publish_trigger BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION prevent_offer_status_self_publish();

CREATE TRIGGER set_offers_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tr_enforce_plan_offer_limits BEFORE INSERT OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION enforce_plan_offer_limits();

CREATE TRIGGER set_payment_transactions_updated_at BEFORE UPDATE ON public.payment_transactions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER prevent_profile_role_escalation_trigger BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION prevent_profile_role_escalation();

CREATE TRIGGER protect_profiles_role_trigger BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION protect_profiles_role();

CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_rfq_contact_details_updated_at BEFORE UPDATE ON public.rfq_contact_details FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_rfq_inquiries_updated_at BEFORE UPDATE ON public.rfq_inquiries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_service_requests_updated_at BEFORE UPDATE ON public.service_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_subscription_plans_updated_at BEFORE UPDATE ON public.subscription_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();

REVOKE ALL PRIVILEGES ON TABLE "public"."ad_campaigns" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ad_campaigns" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ad_campaigns" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."ad_campaigns" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."auth_profile_errors" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_profile_errors" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_profile_errors" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_profile_errors" TO "service_role";

REVOKE ALL PRIVILEGES ON SEQUENCE "public"."auth_profile_errors_id_seq" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auth_profile_errors_id_seq" TO "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auth_profile_errors_id_seq" TO "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."auth_profile_errors_id_seq" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."billing_events" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_events" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_events" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."billing_events" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."blog_articles" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_articles" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_articles" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_articles" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."blog_posts" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_posts" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_posts" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."blog_posts" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."branza_certyfikaty" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_certyfikaty" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_certyfikaty" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_certyfikaty" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."branza_podkategorie" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_podkategorie" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_podkategorie" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_podkategorie" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."branza_technologie" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_technologie" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_technologie" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branza_technologie" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."branze" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branze" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branze" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."branze" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."capacity_request_interests" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, SELECT ON TABLE "public"."capacity_request_interests" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."capacity_request_interests" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."capacity_requests" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, UPDATE ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."capacity_requests" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."certyfikaty" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."certyfikaty" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."certyfikaty" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."certyfikaty" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."companies" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."companies" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."companies" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."companies" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_certificates" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE "public"."company_certificates" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."company_certificates" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_certificates" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_contact_messages" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE "public"."company_contact_messages" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_contact_messages" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_contact_settings" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."company_contact_settings" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_contact_settings" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_entitlement_changes" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE "public"."company_entitlement_changes" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_entitlement_changes" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_plan_changes" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE "public"."company_plan_changes" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_plan_changes" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_project_images" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, UPDATE ON TABLE "public"."company_project_images" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_project_images" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_projects" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, UPDATE ON TABLE "public"."company_projects" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_projects" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."company_verification_reviews" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, SELECT ON TABLE "public"."company_verification_reviews" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."company_verification_reviews" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."contact_messages" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."contact_messages" TO "anon";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_messages" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_messages" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_adresy" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_adresy" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_adresy" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_adresy" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_branze" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_branze" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_branze" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_branze" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_opinie" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_opinie" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_opinie" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_opinie" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_subscriptions" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_subscriptions" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_subscriptions" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_subscriptions" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_verification_requests" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_verification_requests" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_verification_requests" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_verification_requests" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firma_weryfikacje" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_weryfikacje" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_weryfikacje" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firma_weryfikacje" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."firmy" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firmy" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firmy" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."firmy" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."inquiries" FROM PUBLIC, anon, authenticated, service_role;

GRANT INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."inquiries" TO "anon";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inquiries" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inquiries" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."inquiry_attachments" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inquiry_attachments" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inquiry_attachments" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."inquiry_attachments" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."lead_unlocks" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_unlocks" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_unlocks" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."lead_unlocks" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."monetization_products" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monetization_products" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monetization_products" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."monetization_products" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."newsletter_subscribers" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."newsletter_subscribers" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."oferta_certyfikaty" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_certyfikaty" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_certyfikaty" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_certyfikaty" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."oferta_podkategorie" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_podkategorie" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_podkategorie" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_podkategorie" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."oferta_promotions" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_promotions" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_promotions" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferta_promotions" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."oferty" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferty" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferty" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oferty" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."offer_images" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offer_images" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offer_images" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offer_images" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."offers" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offers" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offers" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."offers" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."payment_transactions" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_transactions" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_transactions" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."payment_transactions" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."plan_config" FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON TABLE "public"."plan_config" TO "anon";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."plan_config" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."plan_config" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."portal_events" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."portal_events" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."portal_events" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."portal_events" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."profiles" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."rfq_contact_details" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_contact_details" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_contact_details" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_contact_details" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."rfq_inquiries" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_inquiries" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_inquiries" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rfq_inquiries" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."service_requests" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."service_requests" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."service_requests" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."service_requests" TO "service_role";

REVOKE ALL PRIVILEGES ON TABLE "public"."subscription_plans" FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."subscription_plans" TO "anon";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."subscription_plans" TO "authenticated";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."subscription_plans" TO "service_role";

GRANT SELECT ("branch") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("branch") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("budget_max") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("budget_max") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("budget_min") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("budget_min") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("budget_type") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("budget_type") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("created_at") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("created_at") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("deadline") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("deadline") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("description") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("description") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("expires_at") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("expires_at") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("id") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("id") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("interest_count") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("interest_count") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("is_featured") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("is_featured") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("location") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("location") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("preferred_region") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("preferred_region") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("quantity") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("quantity") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("rejection_reason") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("service_type") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("service_type") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("slug") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("slug") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("status") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("status") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("technical_documentation_available") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("technical_documentation_available") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("title") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("title") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("unit") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("unit") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("views_count") ON TABLE "public"."capacity_requests" TO "anon";

GRANT SELECT ("views_count") ON TABLE "public"."capacity_requests" TO "authenticated";

GRANT SELECT ("company_id") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("company_id") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("created_at") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("created_at") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("display_order") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("display_order") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("id") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("id") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("project_id") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("project_id") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("storage_path") ON TABLE "public"."company_project_images" TO "anon";

GRANT SELECT ("storage_path") ON TABLE "public"."company_project_images" TO "authenticated";

GRANT SELECT ("archived_at") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("archived_at") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("company_id") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("company_id") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("created_at") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("created_at") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("created_by") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("created_by") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("description") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("description") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("id") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("id") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("industry") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("industry") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("nda_confirmation") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("nda_confirmation") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("published_at") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("published_at") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("slug") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("slug") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("status") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("status") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("technology") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("technology") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("title") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("title") ON TABLE "public"."company_projects" TO "authenticated";

GRANT SELECT ("updated_at") ON TABLE "public"."company_projects" TO "anon";

GRANT SELECT ("updated_at") ON TABLE "public"."company_projects" TO "authenticated";

REVOKE ALL PRIVILEGES ON FUNCTION public.admin_change_company_offer_limit(uuid,integer,text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.admin_change_company_offer_limit(uuid,integer,text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.admin_change_company_offer_limit(uuid,integer,text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.admin_change_company_plan(uuid,text,text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.admin_change_company_plan(uuid,text,text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.admin_change_company_plan(uuid,text,text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.admin_set_company_verification(uuid,boolean,text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.admin_set_company_verification(uuid,boolean,text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_set_company_verification(uuid,boolean,text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.admin_set_company_verification(uuid,boolean,text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.count_my_active_capacity_request_interests() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.count_my_active_capacity_request_interests() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.count_my_active_capacity_request_interests() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.count_my_capacity_requests_by_status(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.count_my_capacity_requests_by_status(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.count_my_capacity_requests_by_status(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.count_my_recent_capacity_requests(uuid,timestamp with time zone) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.count_my_recent_capacity_requests(uuid,timestamp with time zone) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.count_my_recent_capacity_requests(uuid,timestamp with time zone) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.enforce_free_plan_offer_limits() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.enforce_free_plan_offer_limits() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.enforce_free_plan_offer_limits() TO "anon";

GRANT EXECUTE ON FUNCTION public.enforce_free_plan_offer_limits() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.enforce_free_plan_offer_limits() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.enforce_plan_offer_limits() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.enforce_plan_offer_limits() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.enforce_plan_offer_limits() TO "anon";

GRANT EXECUTE ON FUNCTION public.enforce_plan_offer_limits() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.enforce_plan_offer_limits() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.get_capacity_request_interests_for_owner(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_capacity_request_interests_for_owner(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.get_capacity_request_interests_for_owner(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.get_current_plan_for_firma(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_current_plan_for_firma(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_current_plan_for_firma(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.get_current_plan_for_firma(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.get_current_plan_for_firma(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.get_my_capacity_request_interests() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_my_capacity_request_interests() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.get_my_capacity_request_interests() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.get_my_capacity_requests(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_my_capacity_requests(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.get_my_capacity_requests(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.handle_firma_opinie_rating_recalc() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.handle_firma_opinie_rating_recalc() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.handle_firma_opinie_rating_recalc() TO "anon";

GRANT EXECUTE ON FUNCTION public.handle_firma_opinie_rating_recalc() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.handle_firma_opinie_rating_recalc() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "anon";

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.handle_offer_promotion_change() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.handle_offer_promotion_change() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.handle_offer_promotion_change() TO "anon";

GRANT EXECUTE ON FUNCTION public.handle_offer_promotion_change() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.handle_offer_promotion_change() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.increment_offer_inquiries(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.increment_offer_inquiries(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.increment_offer_inquiries(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.increment_offer_inquiries(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.increment_offer_inquiries(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.increment_offer_views(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.increment_offer_views(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.increment_offer_views(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.increment_offer_views(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.increment_offer_views(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.is_admin() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_admin() TO "anon";

GRANT EXECUTE ON FUNCTION public.is_admin() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.is_admin() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.is_app_admin() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.is_app_admin() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_app_admin() TO "anon";

GRANT EXECUTE ON FUNCTION public.is_app_admin() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.is_app_admin() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_capacity_request_self_publish() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_capacity_request_self_publish() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_company_certificates_visibility_change() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_company_certificates_visibility_change() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_company_certificates_visibility_change() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_company_certificates_visibility_change() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_company_certificates_visibility_change() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_company_project_images_self_publish() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_company_project_images_self_publish() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_company_project_self_publish() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_company_project_self_publish() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_company_self_verification() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_company_self_verification() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_company_self_verification() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_company_self_verification() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_company_self_verification() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_offer_images_self_publish() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_offer_images_self_publish() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_offer_images_self_publish() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_offer_images_self_publish() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_offer_images_self_publish() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_offer_status_self_publish() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_offer_status_self_publish() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_offer_status_self_publish() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_offer_status_self_publish() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_offer_status_self_publish() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_escalation() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_escalation() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_escalation() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_escalation() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_company_certificates_admin_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_company_certificates_admin_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_company_certificates_admin_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_company_certificates_admin_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_company_certificates_admin_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_firma_opinie_admin_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_firma_opinie_admin_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_firma_opinie_admin_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_firma_opinie_admin_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_firma_opinie_admin_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_firma_verification_requests_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_firma_verification_requests_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_firma_verification_requests_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_firma_verification_requests_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_firma_verification_requests_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_firmy_admin_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_firmy_admin_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_firmy_admin_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_firmy_admin_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_firmy_admin_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_inquiry_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_inquiry_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_inquiry_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_inquiry_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_inquiry_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_oferty_admin_fields() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_oferty_admin_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_oferty_admin_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_oferty_admin_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_oferty_admin_fields() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.protect_profiles_role() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.protect_profiles_role() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_profiles_role() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_profiles_role() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_profiles_role() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.recalculate_firma_rating(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.recalculate_firma_rating(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.recalculate_firma_rating(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.recalculate_firma_rating(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.recalculate_firma_rating(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.refresh_capacity_request_interest_count() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.refresh_capacity_request_interest_count() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.refresh_offer_featured_state(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.refresh_offer_featured_state(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.refresh_offer_featured_state(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.refresh_offer_featured_state(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.refresh_offer_featured_state(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.set_updated_at() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.set_updated_at() TO "anon";

GRANT EXECUTE ON FUNCTION public.set_updated_at() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.set_updated_at() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_certificate_company_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_certificate_company_id_from_path(text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.storage_certificate_company_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_certificate_company_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_certificate_company_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_company_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_company_id_from_path(text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.storage_company_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_company_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_company_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_inquiry_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_inquiry_id_from_path(text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.storage_inquiry_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_inquiry_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_inquiry_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_offer_image_offer_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_offer_image_offer_id_from_path(text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.storage_offer_image_offer_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_offer_image_offer_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_offer_image_offer_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_offer_image_user_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_offer_image_user_id_from_path(text) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.storage_offer_image_user_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_offer_image_user_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_offer_image_user_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_project_company_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_project_company_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_project_company_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_project_company_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.storage_project_id_from_path(text) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.storage_project_id_from_path(text) TO "anon";

GRANT EXECUTE ON FUNCTION public.storage_project_id_from_path(text) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.storage_project_id_from_path(text) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.update_firmy_search_vector() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.update_firmy_search_vector() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.update_firmy_search_vector() TO "anon";

GRANT EXECUTE ON FUNCTION public.update_firmy_search_vector() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.update_firmy_search_vector() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.update_oferty_search_vector() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.update_oferty_search_vector() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.update_oferty_search_vector() TO "anon";

GRANT EXECUTE ON FUNCTION public.update_oferty_search_vector() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.update_oferty_search_vector() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.user_owns_company(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.user_owns_company(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.user_owns_inquiry(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.user_owns_inquiry(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.user_owns_inquiry(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.user_owns_inquiry(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.user_owns_inquiry(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.user_owns_offer(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.user_owns_offer(uuid) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.user_owns_offer(uuid) TO "anon";

GRANT EXECUTE ON FUNCTION public.user_owns_offer(uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.user_owns_offer(uuid) TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.validate_capacity_request_interest() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.validate_capacity_request_interest() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.validate_company_certificates_consistency() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.validate_company_certificates_consistency() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.validate_company_certificates_consistency() TO "anon";

GRANT EXECUTE ON FUNCTION public.validate_company_certificates_consistency() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.validate_company_certificates_consistency() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.validate_company_project_image_consistency() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.validate_company_project_image_consistency() TO "service_role";

REVOKE ALL PRIVILEGES ON FUNCTION public.verify_review_collaboration(uuid,wm_collaboration_verification_method,text,uuid,text,jsonb) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.verify_review_collaboration(uuid,wm_collaboration_verification_method,text,uuid,text,jsonb) TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.verify_review_collaboration(uuid,wm_collaboration_verification_method,text,uuid,text,jsonb) TO "anon";

GRANT EXECUTE ON FUNCTION public.verify_review_collaboration(uuid,wm_collaboration_verification_method,text,uuid,text,jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.verify_review_collaboration(uuid,wm_collaboration_verification_method,text,uuid,text,jsonb) TO "service_role";

COMMENT ON FUNCTION public.get_capacity_request_interests_for_owner(uuid) IS 'Returns a limited, non-contact list of companies interested in a capacity request for the request owner or admin.';

COMMENT ON FUNCTION public.get_my_capacity_request_interests() IS 'Returns the logged-in user''s submitted interests for capacity requests, along with minimal details about the requests for the dashboard UI.';
