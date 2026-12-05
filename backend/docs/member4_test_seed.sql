-- ============================================================================
-- REVIEW ONLY — DO NOT EXECUTE WITHOUT SUPABASE LEAD APPROVAL
-- File: backend/docs/member4_test_seed.sql
-- Target Schema: AIAC-Research-Lab-Dev (backend/migrations/001_initial_schema.sql)
-- Purpose: Safe, deterministic, idempotent test seed data for Member 4
--          (Projects, Outputs across all 6 security-test statuses,
--          Output Authors, People, and prerequisite Pods).
--
-- Insertion Order (respecting Foreign Keys):
--   1. public.pods            (no FK dependencies; required by projects.pod_id)
--   2. public.people          (no FK dependencies; required by output_authors.person_id)
--   3. public.projects        (depends on public.pods.id via pod_id)
--   4. public.outputs         (depends on public.projects.id via project_id)
--   5. public.output_authors  (depends on public.outputs.id & public.people.id)
--
-- Constraints & Rules Respected:
--   - Only INSERT statements (+ read-only verification SELECT queries).
--   - Zero ALTER, DROP, TRUNCATE, DELETE, UPDATE, or Storage policy changes.
--   - Deterministic UUIDs & ON CONFLICT DO NOTHING using table PK/UNIQUE constraints.
--   - Outputs start with pdf_url = NULL so live PDF uploads via
--     POST /api/v1/outputs/{output_id}/upload-pdf populate canonical private
--     Storage URIs without creating broken Storage links beforehand.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. public.pods (2 records)
--    Unique constraints: PK (id), uq_pods_slug (slug), uq_pods_number (number),
--                        uq_pods_badge (badge)
--    Check constraints:  chk_pods_number (number ~ '^[0-9]{2}$'),
--                        chk_pods_completed_milestone (0..5)
-- ----------------------------------------------------------------------------
INSERT INTO public.pods (
    id,
    slug,
    number,
    badge,
    name,
    short_focus,
    description,
    icon_svg,
    completed_milestones
)
VALUES
    (
        '11111111-1111-4111-8111-111111111101',
        'pod-01',
        '01',
        'POD 01',
        'Regional NLP & Indic LLMs',
        'Kannada text classification, Indic language models, and verification.',
        'Researches low-resource Indic NLP pipelines, reproducible ML systems, and privacy-preserving telemetry.',
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>',
        4
    ),
    (
        '11111111-1111-4111-8111-111111111102',
        'pod-02',
        '02',
        'POD 02',
        'Edge AI & Vision Systems',
        'Edge quantization, calibration, and auditability benchmarks.',
        'Builds evaluation suites for embedded edge AI, distribution shift, and uncertainty calibration.',
        '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
        3
    )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. public.people (4 records)
--    Unique constraints: PK (id), uq_people_slug (slug)
--    Check constraints:  chk_people_github_url (^https?:// when non-null),
--                        chk_people_links_obj (jsonb_typeof(links) = 'object')
-- ----------------------------------------------------------------------------
INSERT INTO public.people (
    id,
    slug,
    name,
    category,
    affiliation,
    assigned_pod_label,
    interests,
    bio,
    github_url,
    links
)
VALUES
    (
        '22222222-2222-4222-8222-222222222201',
        'dr-ananya-rao',
        'Dr. Ananya Rao',
        'Faculty Lead',
        'Department of Computer Science & Engineering, AIAC',
        'POD 01',
        ARRAY['Formal Verification', 'Edge ML Systems', 'Reproducibility'],
        'Principal investigator leading systems verification and reproducible telemetry pipelines.',
        'https://github.com/aiac-lab',
        '{"website": "https://example.org/ananya-rao"}'::jsonb
    ),
    (
        '22222222-2222-4222-8222-222222222202',
        'rohan-kulkarni',
        'Rohan Kulkarni',
        'Student Researcher',
        'AIAC Research Lab',
        'POD 01',
        ARRAY['Distributed Tracing', 'Rust', 'Runtime Monitoring'],
        'Undergraduate researcher focusing on low-overhead runtime telemetry and signed artifact verification.',
        'https://github.com/aiac-lab',
        '{}'::jsonb
    ),
    (
        '22222222-2222-4222-8222-222222222203',
        'meera-nair',
        'Meera Nair',
        'Student Researcher',
        'AIAC Research Lab',
        'POD 02',
        ARRAY['Model Calibration', 'Uncertainty Quantification', 'Benchmarks'],
        'Works on calibration error metrics and shift-robust evaluation harnesses.',
        'https://github.com/aiac-lab',
        '{}'::jsonb
    ),
    (
        '22222222-2222-4222-8222-222222222204',
        'prof-vikram-desai',
        'Prof. Vikram Desai',
        'Faculty Advisor',
        'Department of Artificial Intelligence & Data Science, AIAC',
        'POD 02',
        ARRAY['AI Safety', 'Auditability', 'Governance Benchmarks'],
        'Co-advisor for trustworthy evaluation standards and technical report reviews.',
        'https://github.com/aiac-lab',
        '{}'::jsonb
    )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. public.projects (2 records)
--    Foreign keys:       pod_id -> public.pods(id) ON DELETE RESTRICT
--    Unique constraints: PK (id), uq_projects_slug (slug)
--    Check constraints:  chk_projects_status IN
--                          ('Proposed', 'Active', 'Validating', 'Completed', 'Published')
--                        URL checks (^https?:// when non-null)
-- ----------------------------------------------------------------------------
INSERT INTO public.projects (
    id,
    slug,
    title,
    pod_id,
    status,
    objective,
    tech_stack,
    cycle,
    code_url,
    report_url,
    demo_url
)
VALUES
    (
        '33333333-3333-4333-8333-333333333301',
        'verifiable-edge-telemetry',
        'Verifiable Edge Telemetry & Artifact Integrity',
        '11111111-1111-4111-8111-111111111101',
        'Published',
        'Design and validate deterministic telemetry signing and lightweight runtime invariants for edge inference nodes.',
        ARRAY['Python', 'FastAPI', 'PostgreSQL', 'Rust', 'ONNX'],
        'Cycle 2026.1',
        'https://github.com/aiac-lab/verifiable-edge-telemetry',
        'https://example.org/reports/verifiable-edge-telemetry',
        'https://example.org/demos/verifiable-edge-telemetry'
    ),
    (
        '33333333-3333-4333-8333-333333333302',
        'calibrated-shift-audit',
        'Calibrated Shift Audit Suite',
        '11111111-1111-4111-8111-111111111102',
        'Active',
        'Benchmark calibration drift and selective abstention thresholds across institutional tabular and vision datasets.',
        ARRAY['Python', 'PyTorch', 'Scikit-Learn'],
        'Cycle 2026.2',
        'https://github.com/aiac-lab/calibrated-shift-audit',
        NULL,
        NULL
    )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. public.outputs (6 records — covering all 6 required status values)
--    Foreign keys:       project_id -> public.projects(id) ON DELETE SET NULL
--    Unique constraints: PK (id), uq_outputs_slug (slug)
--    Check constraints:  chk_outputs_type IN (
--                          'Publications', 'Preprints', 'Technical Reports',
--                          'Benchmark Reports', 'Posters', 'Demos',
--                          'Open Source Releases'
--                        )
--                        URL checks (^https?:// when non-null)
--    Note: outputs.status has no SQL CHECK constraint; backend requires exact
--          lowercase 'published' for PDF signed URL generation and returns
--          HTTP 403 for every other status.
-- ----------------------------------------------------------------------------
INSERT INTO public.outputs (
    id,
    slug,
    project_id,
    type,
    title,
    authors_display,
    display_date,
    published_date,
    status,
    summary,
    pdf_url,
    code_url,
    demo_url
)
VALUES
    -- (1) published: ONLY status permitted to generate/serve signed PDF URLs
    (
        '44444444-4444-4444-8444-444444444401',
        'verifiable-edge-telemetry-paper',
        '33333333-3333-4333-8333-333333333301',
        'Publications',
        'Deterministic Provenance Chains for Edge Inference Telemetry',
        'Dr. Ananya Rao, Rohan Kulkarni',
        'March 2026',
        DATE '2026-03-15',
        'published',
        'Presents a tamper-evident provenance protocol for constrained edge inference devices with sub-2ms verification overhead.',
        NULL,
        'https://github.com/aiac-lab/verifiable-edge-telemetry',
        'https://example.org/demos/provenance-chains'
    ),
    -- (2) draft: admin/faculty PDF upload allowed, returns signed_url=null, GET /pdf -> 403
    (
        '44444444-4444-4444-8444-444444444402',
        'verifiable-edge-telemetry-draft',
        '33333333-3333-4333-8333-333333333301',
        'Preprints',
        'Bounded-Memory Replay Buffers for Telemetry Auditing (Draft)',
        'Rohan Kulkarni, Dr. Ananya Rao',
        'April 2026 (Draft)',
        NULL,
        'draft',
        'Working preprint analyzing ring-buffer retention bounds for verifiable telemetry replay under flash-storage wear constraints.',
        NULL,
        'https://github.com/aiac-lab/verifiable-edge-telemetry',
        NULL
    ),
    -- (3) archived: historical output, PDF access blocked with HTTP 403 & pdf_url redacted
    (
        '44444444-4444-4444-8444-444444444403',
        'edge-telemetry-v1-archived-report',
        '33333333-3333-4333-8333-333333333301',
        'Technical Reports',
        'Preliminary Architecture Specification for Telemetry Attestation v1',
        'Dr. Ananya Rao, Prof. Vikram Desai',
        'November 2025',
        DATE '2025-11-20',
        'archived',
        'Superseded architecture specification from Phase 1 hardware prototype evaluations; retained for historical reference only.',
        NULL,
        NULL,
        NULL
    ),
    -- (4) under_review: manuscript in review, PDF access blocked with HTTP 403
    (
        '44444444-4444-4444-8444-444444444404',
        'telemetry-attestation-benchmarks-review',
        '33333333-3333-4333-8333-333333333301',
        'Benchmark Reports',
        'Cross-Platform Attestation Latency Benchmarks Under Fault Injection',
        'Meera Nair, Rohan Kulkarni, Dr. Ananya Rao',
        'May 2026 (Under Review)',
        NULL,
        'under_review',
        'Comparative benchmark report evaluating signature verification latency and fault tolerance across ARM Cortex-A and x86 edge gateways.',
        NULL,
        'https://github.com/aiac-lab/verifiable-edge-telemetry',
        NULL
    ),
    -- (5) unpublished: withheld/internal output, PDF access blocked with HTTP 403
    (
        '44444444-4444-4444-8444-444444444405',
        'internal-telemetry-poster-unpublished',
        '33333333-3333-4333-8333-333333333301',
        'Posters',
        'Symposium Poster: Integrity Checks for Institutional Sensor Grids',
        'Meera Nair, Prof. Vikram Desai',
        'February 2026 (Unpublished)',
        NULL,
        'unpublished',
        'Internal research showcase poster pending final dataset release approval before public publication.',
        NULL,
        NULL,
        NULL
    ),
    -- (6) custom_unknown: arbitrary non-standard status, default-denied with HTTP 403
    (
        '44444444-4444-4444-8444-444444444406',
        'telemetry-inspector-custom-status',
        '33333333-3333-4333-8333-333333333301',
        'Demos',
        'Interactive Telemetry Proof Inspector Sandbox',
        'Rohan Kulkarni',
        'June 2026 (Staging)',
        NULL,
        'custom_unknown',
        'Staging output record with a non-standard status value used to verify default-deny PDF access and redaction rules.',
        NULL,
        'https://github.com/aiac-lab/verifiable-edge-telemetry',
        'https://example.org/demos/proof-inspector'
    )
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. public.output_authors (12 records linking all 6 outputs to people)
--    Foreign keys:       output_id -> public.outputs(id) ON DELETE CASCADE
--                        person_id -> public.people(id)  ON DELETE CASCADE
--    Unique constraints: PK (output_id, person_id),
--                        uq_output_authors_order (output_id, author_order)
--    Check constraints:  chk_output_authors_order (author_order >= 1)
-- ----------------------------------------------------------------------------
INSERT INTO public.output_authors (output_id, person_id, author_order)
VALUES
    -- Output 1 (published): Dr. Ananya Rao, Rohan Kulkarni
    ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201', 1),
    ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222202', 2),

    -- Output 2 (draft): Rohan Kulkarni, Dr. Ananya Rao
    ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222202', 1),
    ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222201', 2),

    -- Output 3 (archived): Dr. Ananya Rao, Prof. Vikram Desai
    ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222201', 1),
    ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222204', 2),

    -- Output 4 (under_review): Meera Nair, Rohan Kulkarni, Dr. Ananya Rao
    ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222203', 1),
    ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222202', 2),
    ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222201', 3),

    -- Output 5 (unpublished): Meera Nair, Prof. Vikram Desai
    ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222203', 1),
    ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222204', 2),

    -- Output 6 (custom_unknown): Rohan Kulkarni
    ('44444444-4444-4444-8444-444444444406', '22222222-2222-4222-8222-222222222202', 1)
ON CONFLICT DO NOTHING;


-- ============================================================================
-- 6. VERIFICATION SELECT QUERIES (Read-Only)
-- ============================================================================

-- Check record counts across all 5 Member 4 tables
SELECT 'pods' AS table_name, COUNT(*) AS row_count FROM public.pods
UNION ALL
SELECT 'people', COUNT(*) FROM public.people
UNION ALL
SELECT 'projects', COUNT(*) FROM public.projects
UNION ALL
SELECT 'outputs', COUNT(*) FROM public.outputs
UNION ALL
SELECT 'output_authors', COUNT(*) FROM public.output_authors;

-- Verify all 6 outputs, their statuses, and their project + pod relationships
SELECT
    o.id AS output_id,
    o.slug AS output_slug,
    o.type,
    o.status,
    o.pdf_url,
    o.authors_display,
    p.id AS project_id,
    p.slug AS project_slug,
    p.status AS project_status,
    pod.slug AS pod_slug,
    pod.badge AS pod_badge
FROM public.outputs o
LEFT JOIN public.projects p ON p.id = o.project_id
LEFT JOIN public.pods pod ON pod.id = p.pod_id
ORDER BY o.id;

-- Verify ordered author relationships connecting people to outputs
SELECT
    o.slug AS output_slug,
    o.status AS output_status,
    oa.author_order,
    pe.id AS person_id,
    pe.slug AS person_slug,
    pe.name AS person_name,
    pe.category
FROM public.output_authors oa
JOIN public.outputs o ON o.id = oa.output_id
JOIN public.people pe ON pe.id = oa.person_id
ORDER BY o.id, oa.author_order;
