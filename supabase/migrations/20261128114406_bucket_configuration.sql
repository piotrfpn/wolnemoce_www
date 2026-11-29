DO $wm_staging_gate$
BEGIN
  IF (SELECT count(*) FROM pg_class r JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='public' AND r.relkind IN ('r','p')) <> 48 
     OR EXISTS (SELECT 1 FROM auth.users) OR EXISTS (SELECT 1 FROM storage.buckets) THEN
    RAISE EXCEPTION 'Expected BASELINE V1 plus empty Auth and Storage on WolneMoce staging';
  END IF;
END
$wm_staging_gate$;

-- Bucket configuration only. No stored objects, owners, or production content.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types, type) VALUES
  ('blog-images', 'blog-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[], 'STANDARD'),
  ('company-certificates-private', 'company-certificates-private', false, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[], 'STANDARD'),
  ('company-certificates-public', 'company-certificates-public', true, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[], 'STANDARD'),
  ('company-presentations', 'company-presentations', false, NULL, NULL, 'STANDARD'),
  ('company-project-images', 'company-project-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[], 'STANDARD'),
  ('inquiry-attachments', 'inquiry-attachments', false, NULL, NULL, 'STANDARD'),
  ('offer-images', 'offer-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[], 'STANDARD');
