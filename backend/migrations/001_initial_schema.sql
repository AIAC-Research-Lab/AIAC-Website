-- ============================================================================
-- AIAC Research Lab Website - Initial PostgreSQL / Supabase Schema Migration
-- Migration: 001_initial_schema.sql
-- Source: Approved final_database_schema.md (13 tables across 6 core modules)
--
-- IMPORTANT SECURITY NOTES:
--   * RLS is enabled on all 13 tables.
--   * Admin/faculty RLS checks rely exclusively on server-managed `app_metadata`
--     claims (never client-editable `user_metadata`).
--   * `student_applications` is strictly private (zero `anon` privileges/policies);
--     submissions must be routed through the FastAPI backend using the server-only
--     SUPABASE_SERVICE_ROLE_KEY (never expose service_role to frontend code).
--   * `pods.icon_svg` must be sanitized on write (backend) and render (frontend).
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared Trigger Function: Automatic `updated_at` Timestamp Maintenance
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = pg_catalog.now();
    RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. PODS MODULE
-- ============================================================================

-- 1.1 pods
CREATE TABLE public.pods (
    id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                 text        NOT NULL,
    number               char(2)     NOT NULL,
    badge                text        NOT NULL,
    name                 text        NOT NULL,
    short_focus          text        NOT NULL,
    description          text        NOT NULL,
    icon_svg             text        NOT NULL,
    completed_milestones smallint    NOT NULL DEFAULT 0,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_pods_slug                 UNIQUE (slug),
    CONSTRAINT uq_pods_number               UNIQUE (number),
    CONSTRAINT uq_pods_badge                UNIQUE (badge),
    CONSTRAINT chk_pods_number              CHECK (number ~ '^[0-9]{2}$'),
    CONSTRAINT chk_pods_completed_milestone CHECK (completed_milestones BETWEEN 0 AND 5)
);

-- 1.2 milestone_definitions
CREATE TABLE public.milestone_definitions (
    stage_index smallint PRIMARY KEY,
    percentage  smallint NOT NULL,
    stage       text     NOT NULL,
    description text     NOT NULL,

    CONSTRAINT uq_milestone_definitions_percentage  UNIQUE (percentage),
    CONSTRAINT uq_milestone_definitions_stage       UNIQUE (stage),
    CONSTRAINT chk_milestone_definitions_stage_idx  CHECK (stage_index BETWEEN 1 AND 5),
    CONSTRAINT chk_milestone_definitions_percentage CHECK (percentage IN (20, 40, 60, 80, 100))
);

-- 1.3 resources
CREATE TABLE public.resources (
    id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text        NOT NULL,
    url        text        NOT NULL,
    domain     text        NOT NULL,
    logo_url   text        NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_resources_url      UNIQUE (url),
    CONSTRAINT chk_resources_url     CHECK (url ~ '^https?://'),
    CONSTRAINT chk_resources_logo    CHECK (logo_url IS NULL OR logo_url ~ '^https?://')
);

-- 1.4 pod_resources
CREATE TABLE public.pod_resources (
    pod_id            uuid     NOT NULL REFERENCES public.pods(id) ON DELETE CASCADE,
    resource_id       uuid     NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
    is_top_suggestion boolean  NOT NULL DEFAULT false,
    suggestion_rank   smallint NULL,
    display_order     smallint NULL,

    PRIMARY KEY (pod_id, resource_id),
    CONSTRAINT chk_pod_resources_top_suggestion_rank CHECK (
        (is_top_suggestion = false AND suggestion_rank IS NULL)
        OR (is_top_suggestion = true AND suggestion_rank IS NOT NULL AND suggestion_rank >= 1)
    ),
    CONSTRAINT chk_pod_resources_display_order CHECK (display_order IS NULL OR display_order >= 1)
);

CREATE UNIQUE INDEX uq_pod_resources_top_rank
    ON public.pod_resources (pod_id, suggestion_rank)
    WHERE suggestion_rank IS NOT NULL;

CREATE INDEX idx_pod_resources_resource_id
    ON public.pod_resources (resource_id);

-- ============================================================================
-- 2. PEOPLE & COUNCILS MODULE
-- ============================================================================

-- 2.1 people (public directory profiles only; zero private student PII)
CREATE TABLE public.people (
    id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               text        NOT NULL,
    name               text        NOT NULL,
    category           text        NULL,
    affiliation        text        NULL,
    assigned_pod_label text        NULL,
    interests          text[]      NOT NULL DEFAULT '{}',
    bio                text        NULL,
    github_url         text        NULL,
    links              jsonb       NOT NULL DEFAULT '{}'::jsonb,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_people_slug         UNIQUE (slug),
    CONSTRAINT chk_people_github_url  CHECK (github_url IS NULL OR github_url ~ '^https?://'),
    CONSTRAINT chk_people_links_obj   CHECK (jsonb_typeof(links) = 'object')
);

-- 2.2 person_roles
CREATE TABLE public.person_roles (
    id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id  uuid        NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
    role_type  text        NOT NULL,
    role_title text        NOT NULL,
    is_primary boolean     NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_person_roles_person_type_title UNIQUE (person_id, role_type, role_title),
    CONSTRAINT chk_person_roles_role_type        CHECK (role_type IN ('leadership', 'council_lead', 'pod_anchor', 'researcher'))
);

CREATE UNIQUE INDEX uq_person_roles_one_primary_per_person
    ON public.person_roles (person_id)
    WHERE is_primary = true;

CREATE INDEX idx_person_roles_person_id
    ON public.person_roles (person_id);

CREATE INDEX idx_person_roles_role_type
    ON public.person_roles (role_type);

-- 2.3 person_pods
CREATE TABLE public.person_pods (
    person_id       uuid        NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
    pod_id          uuid        NOT NULL REFERENCES public.pods(id) ON DELETE CASCADE,
    assignment_role text        NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (person_id, pod_id, assignment_role),
    CONSTRAINT chk_person_pods_assignment_role CHECK (assignment_role IN ('oversight', 'council_liaison', 'pod_anchor', 'researcher'))
);

CREATE INDEX idx_person_pods_pod_id
    ON public.person_pods (pod_id);

-- 2.4 councils
CREATE TABLE public.councils (
    id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               text        NOT NULL,
    council_name       text        NOT NULL,
    lead_person_id     uuid        NULL REFERENCES public.people(id) ON DELETE SET NULL,
    primary_pod_id     uuid        NULL REFERENCES public.pods(id) ON DELETE SET NULL,
    assigned_pod_label text        NOT NULL,
    mandate            text        NOT NULL,
    interests          text[]      NOT NULL DEFAULT '{}',
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_councils_slug         UNIQUE (slug),
    CONSTRAINT uq_councils_council_name UNIQUE (council_name)
);

CREATE INDEX idx_councils_lead_person_id
    ON public.councils (lead_person_id);

CREATE INDEX idx_councils_primary_pod_id
    ON public.councils (primary_pod_id);

-- ============================================================================
-- 3. PROJECTS MODULE
-- ============================================================================

-- 3.1 projects
CREATE TABLE public.projects (
    id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug       text        NOT NULL,
    title      text        NOT NULL,
    pod_id     uuid        NOT NULL REFERENCES public.pods(id) ON DELETE RESTRICT,
    status     text        NOT NULL,
    objective  text        NOT NULL,
    tech_stack text[]      NOT NULL DEFAULT '{}',
    cycle      text        NOT NULL,
    code_url   text        NULL,
    report_url text        NULL,
    demo_url   text        NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_projects_slug       UNIQUE (slug),
    CONSTRAINT chk_projects_status    CHECK (status IN ('Proposed', 'Active', 'Validating', 'Completed', 'Published')),
    CONSTRAINT chk_projects_code_url  CHECK (code_url IS NULL OR code_url ~ '^https?://'),
    CONSTRAINT chk_projects_report    CHECK (report_url IS NULL OR report_url ~ '^https?://'),
    CONSTRAINT chk_projects_demo_url  CHECK (demo_url IS NULL OR demo_url ~ '^https?://')
);

CREATE INDEX idx_projects_pod_id
    ON public.projects (pod_id);

CREATE INDEX idx_projects_status
    ON public.projects (status);

CREATE INDEX idx_projects_cycle
    ON public.projects (cycle);

-- ============================================================================
-- 4. OUTPUTS MODULE
-- ============================================================================

-- 4.1 outputs
CREATE TABLE public.outputs (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            text        NOT NULL,
    project_id      uuid        NULL REFERENCES public.projects(id) ON DELETE SET NULL,
    type            text        NOT NULL,
    title           text        NOT NULL,
    authors_display text        NOT NULL,
    display_date    text        NOT NULL,
    published_date  date        NULL,
    status          text        NOT NULL,
    summary         text        NOT NULL,
    pdf_url         text        NULL,
    code_url        text        NULL,
    demo_url        text        NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_outputs_slug     UNIQUE (slug),
    CONSTRAINT chk_outputs_type    CHECK (type IN (
        'Publications',
        'Preprints',
        'Technical Reports',
        'Benchmark Reports',
        'Posters',
        'Demos',
        'Open Source Releases'
    )),
    CONSTRAINT chk_outputs_pdf_url  CHECK (pdf_url IS NULL OR pdf_url ~ '^https?://'),
    CONSTRAINT chk_outputs_code_url CHECK (code_url IS NULL OR code_url ~ '^https?://'),
    CONSTRAINT chk_outputs_demo_url CHECK (demo_url IS NULL OR demo_url ~ '^https?://')
);

CREATE INDEX idx_outputs_project_id
    ON public.outputs (project_id);

CREATE INDEX idx_outputs_type
    ON public.outputs (type);

CREATE INDEX idx_outputs_published_date
    ON public.outputs (published_date DESC NULLS LAST);

-- 4.2 output_authors
CREATE TABLE public.output_authors (
    output_id    uuid     NOT NULL REFERENCES public.outputs(id) ON DELETE CASCADE,
    person_id    uuid     NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
    author_order smallint NOT NULL DEFAULT 1,

    PRIMARY KEY (output_id, person_id),
    CONSTRAINT uq_output_authors_order  UNIQUE (output_id, author_order),
    CONSTRAINT chk_output_authors_order CHECK (author_order >= 1)
);

CREATE INDEX idx_output_authors_person_id
    ON public.output_authors (person_id);

-- ============================================================================
-- 5. UPDATES MODULE
-- ============================================================================

-- 5.1 updates
CREATE TABLE public.updates (
    id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    slug           text        NOT NULL,
    display_date   text        NOT NULL,
    published_date date        NULL,
    category       text        NOT NULL,
    title          text        NOT NULL,
    description    text        NOT NULL,
    pod_id         uuid        NULL REFERENCES public.pods(id) ON DELETE SET NULL,
    tag            text        NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_updates_slug      UNIQUE (slug),
    CONSTRAINT chk_updates_category CHECK (category IN (
        'Research Update',
        'Engineering Update',
        'Workshop',
        'Event',
        'Announcement',
        'Milestone'
    ))
);

CREATE INDEX idx_updates_category
    ON public.updates (category);

CREATE INDEX idx_updates_pod_id
    ON public.updates (pod_id);

CREATE INDEX idx_updates_published_date
    ON public.updates (published_date DESC NULLS LAST);

-- ============================================================================
-- 6. STUDENT APPLICATIONS MODULE (PRIVATE PII)
-- ============================================================================

-- 6.1 student_applications
CREATE TABLE public.student_applications (
    id                      uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    application_ref         text        NOT NULL,
    intake_cycle            text        NOT NULL DEFAULT 'Cycle 2026.1',
    full_name               text        NOT NULL,
    usn                     text        NOT NULL,
    college_email           text        NOT NULL,
    phone                   text        NOT NULL,
    college                 text        NOT NULL,
    program                 text        NOT NULL,
    study_year              text        NOT NULL,
    github_url              text        NOT NULL,
    research_interest       text        NOT NULL,
    experience              text        NOT NULL,
    motivation              text        NOT NULL,
    weekly_hours            text        NOT NULL,
    evaluation_acknowledged boolean     NOT NULL,
    submitted_at            timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT uq_student_applications_ref         UNIQUE (application_ref),
    CONSTRAINT uq_student_applications_cycle_usn   UNIQUE (intake_cycle, usn),
    CONSTRAINT uq_student_applications_cycle_email UNIQUE (intake_cycle, college_email),

    CONSTRAINT chk_student_applications_full_name
        CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 120),
    CONSTRAINT chk_student_applications_usn
        CHECK (usn = upper(btrim(usn)) AND char_length(usn) BETWEEN 1 AND 30),
    CONSTRAINT chk_student_applications_college_email
        CHECK (college_email = lower(btrim(college_email)) AND char_length(college_email) <= 254),
    CONSTRAINT chk_student_applications_phone
        CHECK (char_length(btrim(phone)) BETWEEN 7 AND 20),
    CONSTRAINT chk_student_applications_college
        CHECK (char_length(btrim(college)) BETWEEN 1 AND 160),
    CONSTRAINT chk_student_applications_program
        CHECK (char_length(btrim(program)) BETWEEN 1 AND 120),
    CONSTRAINT chk_student_applications_study_year
        CHECK (study_year IN ('1st year', '2nd year', '3rd year', '4th year', 'Other')),
    CONSTRAINT chk_student_applications_github_url
        CHECK (github_url ~ '^https://.*' AND char_length(github_url) <= 2048),
    CONSTRAINT chk_student_applications_research_interest
        CHECK (char_length(btrim(research_interest)) BETWEEN 1 AND 160),
    CONSTRAINT chk_student_applications_experience
        CHECK (char_length(btrim(experience)) BETWEEN 1 AND 1200),
    CONSTRAINT chk_student_applications_motivation
        CHECK (char_length(btrim(motivation)) BETWEEN 20 AND 1500),
    CONSTRAINT chk_student_applications_weekly_hours
        CHECK (weekly_hours IN ('Under 8 hours', '8–10 hours', 'More than 10 hours')),
    CONSTRAINT chk_student_applications_eval_ack
        CHECK (evaluation_acknowledged = true)
);

CREATE INDEX idx_student_applications_cycle_submitted
    ON public.student_applications (intake_cycle, submitted_at DESC);

-- ============================================================================
-- 7. AUTOMATIC `updated_at` TRIGGERS (All 8 Tables With `updated_at`)
-- ============================================================================

CREATE TRIGGER trg_pods_set_updated_at
    BEFORE UPDATE ON public.pods
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_resources_set_updated_at
    BEFORE UPDATE ON public.resources
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_people_set_updated_at
    BEFORE UPDATE ON public.people
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_councils_set_updated_at
    BEFORE UPDATE ON public.councils
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_projects_set_updated_at
    BEFORE UPDATE ON public.projects
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_outputs_set_updated_at
    BEFORE UPDATE ON public.outputs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_updates_set_updated_at
    BEFORE UPDATE ON public.updates
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_student_applications_set_updated_at
    BEFORE UPDATE ON public.student_applications
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) & LEAST-PRIVILEGE GRANTS / REVOKES
-- ============================================================================

-- Schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Enable RLS on all 13 tables
ALTER TABLE public.pods                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pod_resources         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.people                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.person_roles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.person_pods           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.councils              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outputs               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.output_authors        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.updates               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_applications  ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Group A: 12 Public Directory & Showcase Tables
--   * `anon`: SELECT only
--   * `authenticated`: SELECT for all; INSERT/UPDATE/DELETE gated by RLS to
--                      app_metadata.role IN ('admin', 'faculty')
--   * `service_role`: full server-side access
-- ----------------------------------------------------------------------------

-- pods
REVOKE ALL ON TABLE public.pods FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pods TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.pods TO authenticated;
GRANT ALL ON TABLE public.pods TO service_role;

CREATE POLICY pods_public_select ON public.pods
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY pods_admin_insert ON public.pods
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY pods_admin_update ON public.pods
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY pods_admin_delete ON public.pods
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- milestone_definitions
REVOKE ALL ON TABLE public.milestone_definitions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.milestone_definitions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.milestone_definitions TO authenticated;
GRANT ALL ON TABLE public.milestone_definitions TO service_role;

CREATE POLICY milestone_definitions_public_select ON public.milestone_definitions
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY milestone_definitions_admin_insert ON public.milestone_definitions
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY milestone_definitions_admin_update ON public.milestone_definitions
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY milestone_definitions_admin_delete ON public.milestone_definitions
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- resources
REVOKE ALL ON TABLE public.resources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.resources TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.resources TO authenticated;
GRANT ALL ON TABLE public.resources TO service_role;

CREATE POLICY resources_public_select ON public.resources
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY resources_admin_insert ON public.resources
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY resources_admin_update ON public.resources
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY resources_admin_delete ON public.resources
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- pod_resources
REVOKE ALL ON TABLE public.pod_resources FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pod_resources TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.pod_resources TO authenticated;
GRANT ALL ON TABLE public.pod_resources TO service_role;

CREATE POLICY pod_resources_public_select ON public.pod_resources
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY pod_resources_admin_insert ON public.pod_resources
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY pod_resources_admin_update ON public.pod_resources
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY pod_resources_admin_delete ON public.pod_resources
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- people
REVOKE ALL ON TABLE public.people FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.people TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.people TO authenticated;
GRANT ALL ON TABLE public.people TO service_role;

CREATE POLICY people_public_select ON public.people
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY people_admin_insert ON public.people
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY people_admin_update ON public.people
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY people_admin_delete ON public.people
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- person_roles
REVOKE ALL ON TABLE public.person_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.person_roles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.person_roles TO authenticated;
GRANT ALL ON TABLE public.person_roles TO service_role;

CREATE POLICY person_roles_public_select ON public.person_roles
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY person_roles_admin_insert ON public.person_roles
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY person_roles_admin_update ON public.person_roles
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY person_roles_admin_delete ON public.person_roles
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- person_pods
REVOKE ALL ON TABLE public.person_pods FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.person_pods TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.person_pods TO authenticated;
GRANT ALL ON TABLE public.person_pods TO service_role;

CREATE POLICY person_pods_public_select ON public.person_pods
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY person_pods_admin_insert ON public.person_pods
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY person_pods_admin_update ON public.person_pods
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY person_pods_admin_delete ON public.person_pods
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- councils
REVOKE ALL ON TABLE public.councils FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.councils TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.councils TO authenticated;
GRANT ALL ON TABLE public.councils TO service_role;

CREATE POLICY councils_public_select ON public.councils
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY councils_admin_insert ON public.councils
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY councils_admin_update ON public.councils
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY councils_admin_delete ON public.councils
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- projects
REVOKE ALL ON TABLE public.projects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;
GRANT ALL ON TABLE public.projects TO service_role;

CREATE POLICY projects_public_select ON public.projects
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY projects_admin_insert ON public.projects
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY projects_admin_update ON public.projects
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY projects_admin_delete ON public.projects
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- outputs
REVOKE ALL ON TABLE public.outputs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.outputs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.outputs TO authenticated;
GRANT ALL ON TABLE public.outputs TO service_role;

CREATE POLICY outputs_public_select ON public.outputs
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY outputs_admin_insert ON public.outputs
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY outputs_admin_update ON public.outputs
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY outputs_admin_delete ON public.outputs
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- output_authors
REVOKE ALL ON TABLE public.output_authors FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.output_authors TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.output_authors TO authenticated;
GRANT ALL ON TABLE public.output_authors TO service_role;

CREATE POLICY output_authors_public_select ON public.output_authors
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY output_authors_admin_insert ON public.output_authors
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY output_authors_admin_update ON public.output_authors
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY output_authors_admin_delete ON public.output_authors
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- updates
REVOKE ALL ON TABLE public.updates FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.updates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.updates TO authenticated;
GRANT ALL ON TABLE public.updates TO service_role;

CREATE POLICY updates_public_select ON public.updates
    FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY updates_admin_insert ON public.updates
    FOR INSERT TO authenticated
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY updates_admin_update ON public.updates
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));
CREATE POLICY updates_admin_delete ON public.updates
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

-- ----------------------------------------------------------------------------
-- Group B: Private Admissions Table (`student_applications`)
--   * `PUBLIC`, `anon`: ZERO privileges and ZERO RLS policies
--   * `authenticated`: SELECT/UPDATE/DELETE privileges gated by RLS to
--                      app_metadata.role IN ('admin', 'faculty')
--   * `INSERT`: Routed exclusively via FastAPI backend using server-side
--               `service_role` (never exposed to frontend)
--   * `service_role`: full server-side access
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.student_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.student_applications TO authenticated;
GRANT ALL ON TABLE public.student_applications TO service_role;

CREATE POLICY student_applications_admin_select ON public.student_applications
    FOR SELECT TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

CREATE POLICY student_applications_admin_update ON public.student_applications
    FOR UPDATE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'))
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

CREATE POLICY student_applications_admin_delete ON public.student_applications
    FOR DELETE TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty'));

COMMIT;
