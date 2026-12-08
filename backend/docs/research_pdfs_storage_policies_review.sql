-- ============================================================================
-- REVIEW ONLY — DO NOT EXECUTE AUTOMATICALLY
-- Member 4: Expected Private Supabase Storage Bucket & RLS Policies
-- Target Bucket: research-pdfs (Private, 20 MiB limit, application/pdf only)
--
-- Basis: Derived from backend/app/services/storage_service.py and
--        backend/app/core/auth.py.
-- ============================================================================

-- 1. Private bucket configuration (managed via Supabase Dashboard or SQL)
--    - public = false (mandatory: backend rejects SUPABASE_STORAGE_PUBLIC=true)
--    - file_size_limit = 20971520 (20 MiB, matching MAX_PDF_UPLOAD_BYTES)
--    - allowed_mime_types = {'application/pdf'} (backend uploads with content-type application/pdf)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'research-pdfs',
    'research-pdfs',
    false,
    20971520,
    ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- 2. SELECT policy (authenticated admin/faculty only)
--    Used by backend `upload_output_pdf` when generating an immediate signed URL
--    for published outputs via `get_supabase_user_client(access_token)`.
--    Zero `anon` / `PUBLIC` SELECT policies: public visitors obtain short-lived
--    signed URLs exclusively through `GET /api/v1/outputs/{output_id}/pdf`
--    (which verifies `outputs.status == 'published'` and signs via backend service_role).
CREATE POLICY "research_pdfs_admin_faculty_select"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'research-pdfs'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')
);

-- 3. INSERT policy (authenticated admin/faculty only)
--    Used by `POST /api/v1/outputs/{output_id}/upload-pdf` via `get_supabase_user_client`.
--    Backend writes unique keys under `outputs/<output_id>/<uuid>-<stem>.pdf` with upsert=false.
CREATE POLICY "research_pdfs_admin_faculty_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'research-pdfs'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')
    AND name LIKE 'outputs/%/%.pdf'
);

-- 4. UPDATE policy (authenticated admin/faculty only)
--    Included to align with the 4 policies reported by the Supabase lead.
--    Current backend uploads use `upsert: "false"` with unique UUID filenames,
--    so UPDATE is not invoked today but remains safe for future admin replacements.
CREATE POLICY "research_pdfs_admin_faculty_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'research-pdfs'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')
)
WITH CHECK (
    bucket_id = 'research-pdfs'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')
);

-- 5. DELETE policy (authenticated admin/faculty only)
--    Used by `upload_output_pdf` rollback cleanup (`storage_bucket.remove`) if
--    updating `public.outputs.pdf_url` fails after Storage upload succeeds.
CREATE POLICY "research_pdfs_admin_faculty_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'research-pdfs'
    AND (auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')
);
