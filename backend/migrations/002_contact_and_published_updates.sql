-- Contact submissions stay private to the backend service-role client.
-- Existing updates remain public by default; newly added rows can be hidden
-- by setting is_published to false.

BEGIN;

ALTER TABLE public.updates
    ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_updates_published_feed
    ON public.updates (is_published, published_date DESC NULLS LAST);

DROP POLICY IF EXISTS updates_public_select ON public.updates;
CREATE POLICY updates_public_select ON public.updates
    FOR SELECT TO anon, authenticated
    USING (is_published = true);

CREATE POLICY updates_admin_select ON public.updates
    FOR SELECT TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

CREATE TABLE public.contact_messages (
    id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text        NOT NULL,
    email      text        NOT NULL,
    subject    text        NOT NULL,
    message    text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    status     text        NOT NULL DEFAULT 'new',

    CONSTRAINT chk_contact_messages_name
        CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    CONSTRAINT chk_contact_messages_email
        CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
    CONSTRAINT chk_contact_messages_subject
        CHECK (char_length(btrim(subject)) BETWEEN 1 AND 160),
    CONSTRAINT chk_contact_messages_message
        CHECK (char_length(btrim(message)) BETWEEN 10 AND 5000),
    CONSTRAINT chk_contact_messages_status
        CHECK (status IN ('new', 'read', 'closed'))
);

CREATE INDEX idx_contact_messages_created_at
    ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.contact_messages TO service_role;

COMMIT;
