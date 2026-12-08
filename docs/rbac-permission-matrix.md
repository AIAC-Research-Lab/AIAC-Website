# AIAC Website — RBAC Permission Matrix and Authorization Specification

**Document Status:** Phase 5 Approved Policy & Architecture Specification (Documentation Only)  
**Target System:** Advanced Intelligence and Applied Computing (AIAC) Research Centre Website & Admin Portal — BMSIT, Department of CSE  
**Prepared For:** AIAC Development Team (Members 1–5), HOD & Faculty Reviewers  
**Implementation Scope:** Not yet implemented in backend or frontend code; supersedes draft permission assumptions for Phase 5+ coordination.

---

## Section 1 – Introduction

### What Role-Based Access Control (RBAC) Means

Role-Based Access Control (RBAC) is an authorization model in which system permissions are bound to named **roles** (such as `admin`, `faculty`, `pod_lead`, `scholar`, `student`) rather than directly to individual user accounts or ad-hoc UI checks. Users receive one or more verified roles through an authorized administrative process, and every protected action checks both the caller's role and any resource-level scope (such as ownership or assigned research pod).

### Why AIAC Needs Role-Based Authorization

The AIAC platform combines three sensitive surfaces in one codebase:

1. **Public Institutional Showcase** (`index.html`, `research.html`, `pods.html`, `projects.html`, `outputs.html`, `people.html`, `reproducibility.html`, `updates.html`) — openly readable research content.
2. **Private Admissions & Applicant Intake** (`application.html`, `auth/register.html`, `student_applications` in PostgreSQL) — contains personal and academic applicant details that must never be exposed to unauthorized users or anonymous clients.
3. **Admin Portal & Research Operations** (`admin/index.html`, `admin/users.html`, and planned modules) — manages user accounts, role assignments, cohort approvals, pod milestones, project lifecycles, and institutional publications.

Without strict, server-enforced RBAC, any authenticated student or external registrant could view private applicant data, alter pod milestones, publish unreviewed research outputs, or elevate their own privileges.

### Authentication vs. Authorization

| Concept | Question Answered | AIAC Mechanism (Current & Planned) |
| :--- | :--- | :--- |
| **Authentication (AuthN)** | *Who is the caller?* | Verifies identity via institutional email/password (Argon2 hashing planned), issuing a signed JWT session via FastAPI (`/api/v1/auth/login`). |
| **Authorization (AuthZ)** | *What is this verified caller allowed to do on this specific resource?* | Evaluates the caller's active account status, server-stored role, and resource/pod scope in FastAPI dependencies and Supabase PostgreSQL Row Level Security (RLS). |

Authentication alone never grants administrative or pod-management access. A valid login only establishes identity; authorization decides every read, write, and approval operation.

### Purpose of This Specification

This document defines the canonical roles, module-level permission matrix, approval workflows, security boundaries, archiving rules, and backend integration requirements for AIAC. It serves as the single reference contract between Member 1 (Backend/Database), Member 2 (Auth/RBAC/Admin Portal), and Members 3–5 before authorization logic is implemented.

---

## Section 2 – System Roles

AIAC defines **five** canonical system roles. The backend stores and enforces canonical lowercase identifiers, while the Admin Portal UI displays human-readable labels.

| Canonical Backend ID | UI Display Label | Responsibility & Access Boundaries |
| :--- | :--- | :--- |
| `admin` | **Admin** | Institution-wide administrative authority across user accounts, role provisioning, final application approval, research pods, projects, outputs, public people directory, permitted application settings, and audit logs. Cannot self-demote or disable the last active `admin` account. |
| `faculty` | **Faculty** | Academic directors and faculty advisors scoped to their **assigned research pods** and academic responsibilities. Evaluates relevant applications (recommendation only), supervises assigned pod projects, reviews/approves/publishes authorized outputs, and views users linked to their assigned pods. Has no institution-wide user management or system settings access. |
| `pod_lead` | **Pod Lead** | Senior student researchers scoped strictly to **their assigned research pod**. Views pod members, performs technical evaluation on applications targeting their pod (recommendation only), submits **proposed** project ideas within their pod, updates permitted pod milestones/resources, and reviews scholar output drafts. Cannot approve accounts, assign roles, or access unrelated pods. |
| `scholar` | **Scholar** | Active research contributors enrolled in an assigned pod/project. Views own profile, own application history, and assigned pod/project resources; submits research deliverable updates; and submits/edits **own output drafts** prior to approval. Cannot publish outputs directly, evaluate others' applications, or access administrative controls. |
| `student` | **Student** | Prospective applicants or general undergraduate members. Accesses public research information (pods, projects, published outputs, public people directory), views/edits own basic profile, submits permitted applications, and tracks own application status. Has zero access to administrative modules or private research data. |

### Separation of Account Categories and System Roles

During registration (`auth/register.html`), new users select an **Account Category**:
- `student_applicant` (**Student Applicant**)
- `research_applicant` (**Research Applicant**)

**Account categories are NOT system roles.** They are intake classification labels used solely to route and contextualize an applicant's registration. Selecting an account category must never automatically grant `admin`, `faculty`, `pod_lead`, or `scholar` permissions, and must never bypass administrative verification.

---

## Section 3 – Final Role-Permission Matrix

### Permission Label Definitions

- **Yes** – Action is permitted across the module (subject to general validation and non-destructive archiving rules).
- **No** – Action is denied.
- **Scoped** – Action is permitted **only** for the user's own records or records within their assigned research pod / academic responsibility.
- **Proposed** – Action is permitted to create a draft or proposal, which remains inactive/unpublished until reviewed and approved by authorized personnel.
- **N/A** – Action does not apply to the nature of the module.

> **Consistency Note:** In accordance with Approved Decision 7, normal Admin Portal operations never permanently delete users or applications (`Delete/Archive` means soft suspension, deactivation, or archival). All 7 approved policy decisions from Section 11 are enforced across the rows below.

| Role | Module | View | Create | Edit | Delete/Archive | Approve | Additional Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | **Dashboard** | Yes | N/A | N/A | N/A | N/A | Institution-wide metrics and audit log visibility. |
| **Admin** | **User Management** | Yes | Yes | Yes | Yes | Yes | Full user governance, status changes, and role assignment. `Delete/Archive` is soft-deactivate/suspend only (no permanent deletion). Cannot self-demote or disable the last active `admin`. |
| **Admin** | **Applications** | Yes | No | Yes | Yes | Yes | Reviews all applications, records decisions, gives final approval, and triggers onboarding. `Delete/Archive` is archival only (no permanent deletion). |
| **Admin** | **Research Pods** | Yes | Yes | Yes | Yes | Yes | Institution-wide pod creation, milestone oversight, and pod archival across all pods. |
| **Admin** | **Projects** | Yes | Yes | Yes | Yes | Yes | Oversees all projects across all pods; approves proposals into `Active` state; archives completed/cancelled projects. |
| **Admin** | **Outputs** | Yes | Yes | Yes | Yes | Yes | Full lifecycle management; approves and publishes institutional outputs; archives deprecated outputs. |
| **Admin** | **People** | Yes | Yes | Yes | Yes | N/A | Manages public directory profiles (`people`), council roles (`person_roles`), and pod anchors (`person_pods`). |
| **Admin** | **Profile** | Scoped | N/A | Scoped | N/A | N/A | Views and edits own basic profile fields only; cannot self-assign `role` or bypass role-governance rules. |
| **Admin** | **Settings** | Yes | N/A | Yes | N/A | N/A | Permitted application/cycle configuration only; server secrets, DB keys, and `SUPABASE_SERVICE_ROLE_KEY` are never exposed or editable in UI. |
| **Faculty** | **Dashboard** | Scoped | N/A | N/A | N/A | N/A | Shows metrics and audit summaries scoped to assigned pods and academic responsibilities; excludes system-wide user/settings panels. |
| **Faculty** | **User Management** | Scoped | No | No | No | No | Read-only visibility restricted to users in assigned pods and relevant applicants (Decision 2). Cannot create users, change roles, suspend accounts, or view unrelated users. |
| **Faculty** | **Applications** | Scoped | No | Scoped | No | No | Evaluates applications relevant to assigned academic responsibilities; may add evaluation notes and recommendations only. Final approval/activation belongs exclusively to `admin` (Decision 1). |
| **Faculty** | **Research Pods** | Scoped | No | Scoped | No | Scoped | Manages only assigned research pods (Decision 3); updates permitted research info and reviews pod activities. Cannot create, modify, or delete unrelated pods. |
| **Faculty** | **Projects** | Scoped | Scoped | Scoped | No | Scoped | Supervises projects in assigned pods; can review and approve pod project proposals into `Active` state (Decision 5). Cannot manage unrelated pods. |
| **Faculty** | **Outputs** | Scoped | Scoped | Scoped | No | Scoped | Reviews scholar/pod drafts and approves/publishes authorized outputs within assigned pods/responsibilities (Decision 6). Cannot delete approved institutional outputs. |
| **Faculty** | **People** | Yes | No | No | No | N/A | Views public institutional directory; directory mutations remain restricted to `admin` unless explicitly delegated later. |
| **Faculty** | **Profile** | Scoped | N/A | Scoped | N/A | N/A | Views and edits own non-privileged profile fields only; cannot modify own `role`, `status`, or assigned pods. |
| **Faculty** | **Settings** | No | N/A | No | N/A | N/A | No access to system or administrative settings. |
| **Pod Lead** | **Dashboard** | Scoped | N/A | N/A | N/A | N/A | Pod-level summary (own pod milestones, pod members, pod projects) only; no institutional user stats or global audit logs. |
| **Pod Lead** | **User Management** | No | No | No | No | No | Must **not** access institution-wide User Management, create users, change roles, or change account status. Pod roster visibility is served via People/Pod views. |
| **Pod Lead** | **Applications** | Scoped | No | Scoped | No | No | Views applications whose applicant selected their assigned pod; may add technical evaluation comments and recommendations only (Decision 4). Cannot approve, activate, or assign roles. |
| **Pod Lead** | **Research Pods** | Scoped | No | Scoped | No | No | Views and updates permitted pod activities, milestones, and resources for their assigned pod only. Cannot create, delete, or edit other pods. |
| **Pod Lead** | **Projects** | Scoped | Proposed | Scoped | No | No | Creates project proposals within their assigned pod in `Proposed`/draft state (Decision 5); edits own pod proposals/updates. Requires `faculty` or `admin` approval to become `Active`. |
| **Pod Lead** | **Outputs** | Scoped | Proposed | Scoped | No | No | Submits pod output drafts, edits own unapproved drafts, and adds review feedback on pod scholar drafts (Decision 6). Cannot approve or publish outputs. |
| **Pod Lead** | **People** | Scoped | No | No | No | N/A | Views public directory and members assigned to their pod; cannot edit institutional directory entries. |
| **Pod Lead** | **Profile** | Scoped | N/A | Scoped | N/A | N/A | Views and edits own non-privileged profile fields only; cannot modify `role`, `status`, or `pod`. |
| **Pod Lead** | **Settings** | No | N/A | No | N/A | N/A | Strictly denied. |
| **Scholar** | **Dashboard** | Scoped | N/A | N/A | N/A | N/A | Personal research workspace summary (assigned pod, assigned projects, own draft status) only; no Admin Portal metrics. |
| **Scholar** | **User Management** | No | No | No | No | No | Strictly denied. |
| **Scholar** | **Applications** | Scoped | Yes | No | No | No | Views own application history/status and submits permitted cohort/program applications where applicable; cannot view others' applications. |
| **Scholar** | **Research Pods** | Scoped | No | No | No | No | Views assigned pod workspace details and public pod pages; cannot edit pod milestones or access unrelated internal pod workspaces. |
| **Scholar** | **Projects** | Scoped | No | Scoped | No | No | Views assigned projects and submits permitted research/deliverable updates on assigned projects; cannot create, approve, or delete projects. |
| **Scholar** | **Outputs** | Scoped | Proposed | Scoped | No | No | Views published outputs and pod drafts; submits own output drafts (`Proposed`) and edits **own drafts before approval** (Decision 6). Cannot approve, publish, or delete institutional outputs. |
| **Scholar** | **People** | Yes | No | No | No | N/A | Views public directory only (no private student PII such as personal emails or unverified USNs of other users). |
| **Scholar** | **Profile** | Scoped | N/A | Scoped | N/A | N/A | Views and edits own non-privileged profile fields (e.g., research interests, public links); cannot alter `role`, `status`, or `pod`. |
| **Scholar** | **Settings** | No | N/A | No | N/A | N/A | Strictly denied. |
| **Student** | **Dashboard** | No | N/A | N/A | N/A | N/A | Must **not** access the administrative dashboard or internal operational metrics. |
| **Student** | **User Management** | No | No | No | No | No | Strictly denied. |
| **Student** | **Applications** | Scoped | Yes | No | No | No | Submits permitted intake applications (`application.html`) and views **own** application status only; cannot view or edit others' applications. |
| **Student** | **Research Pods** | Yes | No | No | No | N/A | Views public pod catalog information only (`pods.html`, `pod.html`); no internal pod workspace or private member PII. |
| **Student** | **Projects** | Yes | No | No | No | N/A | Views public project listings only (`projects.html`). |
| **Student** | **Outputs** | Yes | No | No | No | N/A | Views published institutional outputs only (`outputs.html`). |
| **Student** | **People** | Yes | No | No | No | N/A | Views public people directory only (`people.html`). |
| **Student** | **Profile** | Scoped | N/A | Scoped | N/A | N/A | Views and edits own basic profile (e.g., name, research interests); cannot alter `role`, `status`, or `pod`. |
| **Student** | **Settings** | No | N/A | No | N/A | N/A | Strictly denied. |

---

## Section 4 – Detailed Role-Wise Permissions

### 1. Admin (`admin`)

- **Institution-Wide Administrative Access:** Full operational visibility across the Admin Portal (`Dashboard`, `User Management`, `Applications`, `Research Pods`, `Projects`, `Outputs`, `People`, and permitted `Settings`).
- **User Management:** Creates accounts manually when required, inspects full user details, edits profile/department/pod assignments, and activates, deactivates, or suspends accounts. Permanent user deletion is disabled in standard operations (Section 8).
- **Authorized Role Assignment:** Exclusively holds authority to assign and change all five system roles (`admin`, `faculty`, `pod_lead`, `scholar`, `student`).
- **Self-Protection & Continuity Rules:** Must be prevented server-side (and in UX) from demoting their own `admin` role, suspending/deactivating their own account, or demoting/disabling the last remaining active `admin` account.
- **Application Approval:** Reviews applications across all pods and categories, overrides/finalizes recommendations from `faculty` and `pod_lead`, grants final approval, activates accounts, and assigns initial roles.
- **Pods, Projects, Outputs & People:** Manages all pods, approves/archives projects, approves/publishes/archives outputs, and curates the public `people` directory.
- **Settings & Audit Visibility:** Configures permitted application settings (e.g., intake cycle status) and inspects immutable audit logs. Never sees or edits raw server secrets in the frontend.

### 2. Faculty (`faculty`)

- **Assigned Research Pod Access:** Scoped strictly to research pods assigned to them (Decision 3). Can review pod activities, supervise pod projects, update permitted pod research information, and approve milestones/proposals within their assigned pods. Cannot edit or delete unrelated pods.
- **Relevant Applicant Evaluation:** Views users belonging to their assigned pods and applicants relevant to their assigned academic responsibilities (Decision 2). Adds evaluation notes and recommendations on relevant applications (Decision 1).
- **Recommendation-Only Application Review:** Cannot issue final account approval, activate pending users, or assign system roles.
- **Assigned Project Supervision:** Reviews `Proposed` projects submitted by `pod_lead` within assigned pods and approves them into `Active` state (Decision 5).
- **Output Review & Authorized Publication:** Evaluates drafts submitted by scholars and pod leads in their supervised scope, and approves/publishes authorized institutional outputs (Decision 6).
- **Explicit Exclusions:** No institution-wide `User Management` directory access, no user creation/suspension/role-assignment rights, and no `Settings` access.

### 3. Pod Lead (`pod_lead`)

- **Assigned Pod Access Only:** Strictly bound to the single research pod (or explicitly assigned pods) linked to their account. Cannot view internal workspaces or manage activities of other pods.
- **Pod Member Visibility:** Views the roster of members assigned to their own pod without gaining institution-wide `User Management` access.
- **Technical Applicant Evaluation (Pod-Scoped):** Views applications where the applicant selected their assigned pod, performs technical evaluation (e.g., 48-hour builder task assessment), and records comments/recommendations (Decision 4). Cannot approve accounts or assign roles.
- **Project Proposal Creation:** Creates new project proposals within their assigned pod; every new proposal enters `Proposed`/draft status and requires `faculty` or `admin` approval before becoming `Active` (Decision 5). Updates milestones and permitted resources within their own pod.
- **Output Draft Review & Feedback:** Submits pod-level output drafts and reviews/comments on scholar drafts within their pod (Decision 6). Cannot approve or publish final institutional outputs.
- **Explicit Exclusions:** No `User Management` actions, no `Settings` access, no account/role provisioning, and no cross-pod authority.

### 4. Scholar (`scholar`)

- **Own Profile & Application History:** Views and updates their own non-privileged profile metadata and inspects their own application history/status.
- **Assigned Research & Project Access:** Views their assigned research pod workspace and assigned projects; submits permitted progress updates and project deliverables on assigned projects.
- **Output Draft Submission:** Submits output drafts (`Proposed`) tied to their own research or assigned projects and edits their **own** drafts prior to approval (Decision 6). Once approved/published, outputs become read-only to the scholar.
- **Explicit Exclusions:** Cannot publish or delete institutional outputs, cannot evaluate other applicants, cannot manage pod milestones or project approvals, and has zero access to `User Management` or `Settings`.

### 5. Student (`student`)

- **Public Research Information:** Reads public pages and catalogs (research overview, pods, projects, published outputs, public people directory, updates).
- **Own Profile & Application Tracking:** Views and edits own basic profile fields, submits permitted applications (`application.html`), and views own application status.
- **Explicit Exclusions:** No access to the Admin Portal `Dashboard`, `User Management`, `Settings`, internal pod workspaces, or other users'/applicants' private records.

---

## Section 5 – Registration and Role Assignment Workflow

No user obtains a privileged role through self-registration. The lifecycle from registration to authorized access follows eleven strict steps:

```
[1. Open Register Page] ──► [2. Select Account Category] ──► [3. Backend Validation]
  (auth/register.html)        (student_applicant OR            - Schema, email & USN checks
                               research_applicant ONLY)        - Strip/reject any client `role`
                                                                        │
                                                                        ▼
[6. Authorized Review] ◄── [5. Pending Status Assigned] ◄── [4. Server Password Hash]
  - Admin/Faculty/Pod Lead   - status = 'pending'             - Argon2 hashing on server
    view within scope        - No privileged access           - Never stored in browser
        │
        ▼
[7. Scoped Recommendations] ──► [8. Admin Final Decision] ──► [9. Authorized Role Provisioning]
  - Faculty / Pod Lead add        - Admin approves or           - Admin assigns system role
    evaluation notes only           rejects application           + pod assignment (audited)
                                                                        │
                                                                        ▼
[11. Role-Based Access Enforced] ◄────────────────────────── [10. Account Activated]
  - FastAPI + RLS verify server-stored role & status            - status = 'active'
```

### Step-by-Step Rules

1. **User opens the registration page (`auth/register.html`):** Enters full name, institutional email, optional USN/Employee ID, password, confirmation, optional research interests, and mandatory ethics/terms acknowledgment.
2. **User selects Account Category:** Chooses only `student_applicant` or `research_applicant`. Privileged roles (`Admin`, `Faculty`, `Pod Lead`) are never offered.
3. **Backend validates registration data:** FastAPI checks email syntax, uniqueness of email and USN/Employee ID, password policy, and ethics acceptance.
4. **Password is securely hashed on the server:** FastAPI hashes the password using **Argon2** before persistence. Plaintext passwords are never logged or returned.
5. **New account receives `pending` status:** The backend sets `status = 'pending'` and assigns no elevated privileges (`student` baseline or unprivileged pending applicant state). Pending accounts cannot access Admin Portal operations or internal pod workspaces.
6. **Authorized reviewers inspect the application:** Appears in the pending review queue visible to `admin` (all), `faculty` (relevant academic scope), and `pod_lead` (if the applicant selected their pod).
7. **Faculty and/or Pod Lead provide recommendations:** Reviewers record technical/academic evaluation notes and a recommendation within their permitted scope (Decisions 1 and 4).
8. **Admin makes the final approval decision:** Only `admin` can approve or reject the registration/application.
9. **Admin assigns the appropriate system role:** Through a protected `admin`-only endpoint, the Admin assigns the verified system role (`student`, `scholar`, or—after formal staff/leadership verification—`pod_lead`, `faculty`, or `admin`) and pod assignment.
10. **Account becomes `active`:** Backend transitions `status` from `pending` to `active` and records an immutable audit event.
11. **Backend grants access:** On login (`POST /api/v1/auth/login`), FastAPI issues credentials tied to the server-stored `role` and `status`, and every subsequent request enforces permissions server-side.

### Non-Negotiable Registration Invariants

- Registration must never allow self-assignment of `admin`, `faculty`, or `pod_lead`.
- Client-supplied `role`, `status`, `permissions`, or `app_metadata` fields in registration or profile payloads must be rejected or ignored by FastAPI.
- Account category (`student_applicant` / `research_applicant`) and system role (`student` / `scholar` / `pod_lead` / `faculty` / `admin`) remain permanently distinct fields.
- Pending accounts must never receive privileged access.

---

## Section 6 – Project and Output Approval Workflows

### Project Approval Workflow (Decision 5)

```
Pod Lead creates proposal (status = 'Proposed')
        │
        ▼
Assigned Faculty reviews proposal (or Admin reviews directly)
        │
        ▼
Faculty (assigned pod) OR Admin approves ──► Project status becomes 'Active'
```

- **Permitted without escalation:** A `pod_lead` may create a project proposal (`Proposed`) and edit its draft details **only within their assigned pod**. `faculty` may create/edit projects within assigned pods.
- **Requires authorized approval:** Transitioning a project from `Proposed` to `Active` (or `Validating`/published visibility) requires approval by the assigned `faculty` advisor or an `admin`. A `pod_lead` cannot self-approve their own proposal into `Active`, and cannot create or edit projects in other pods.

### Output Publication Workflow (Decision 6)

```
Scholar or Pod Lead submits draft (status = 'Draft' / 'Proposed')
  (Scholar may edit own draft prior to approval)
        │
        ▼
Assigned Pod Lead / Faculty reviews & provides feedback
        │
        ▼
Authorized Faculty (assigned scope) OR Admin approves ──► Output is Published
```

- **Permitted for Scholar / Pod Lead:** A `scholar` can create and update their own output drafts related to their own research or assigned projects **before approval**. A `pod_lead` can submit pod drafts and add review feedback on scholar drafts in their pod.
- **Requires authorized approval:** Only authorized `faculty` (within their assigned pod/responsibility) or `admin` can approve and publish institutional outputs. Once approved/published, `scholar` and `pod_lead` cannot edit or delete the published record; corrections require a new review or `admin`/`faculty` intervention.

---

## Section 7 – Security Principles

> **Critical Rule:** **Frontend permission checks are only for user experience. They are NOT security controls.** Hiding sidebar links, disabling buttons, or running client-side validation in `users.js` or `auth-ui.js` can be trivially bypassed via browser DevTools or direct HTTP requests. **FastAPI and PostgreSQL/Supabase RLS must enforce every permission.**

1. **Authentication vs. Authorization:** Never treat "logged in" (`authenticated`) as "authorized". Every endpoint must validate both identity and role/scope.
2. **RBAC & Least Privilege:** Every role receives only the minimum permissions required for its duties. `pod_lead` and `faculty` are pod-scoped, not global.
3. **Deny-by-Default:** Endpoints and database tables reject access unless an explicit permission dependency and/or RLS policy allows it. (As already patterned in `backend/migrations/001_initial_schema.sql`, `REVOKE ALL ... FROM PUBLIC, anon, authenticated` precedes explicit `GRANT` and `CREATE POLICY` statements.)
4. **Server-Side Permission Enforcement:** FastAPI route dependencies (`Depends(...)`) must verify role and permission before executing business logic or database queries.
5. **Resource Ownership Checks:** For `Profile`, `Applications` (`student`/`scholar`), and `Outputs` (`scholar` drafts), the backend must verify `record.user_id == current_user.id` (unless the caller holds an authorized reviewer/admin role).
6. **Pod-Level Access Restrictions:** For `faculty` and `pod_lead`, the backend must verify `target_pod_id in current_user.assigned_pod_ids` before returning private pod data or permitting mutations.
7. **JWT Validation:** FastAPI must validate token signature, expiration (`exp`), issuer/audience, and token type on every protected request. Never trust client-decoded JWT payloads or `user_metadata` for roles; rely on server-verified database state or server-managed `app_metadata` claims.
8. **Active-Account Checks:** Even if a user holds a valid unexpired JWT, FastAPI must verify `current_user.status == 'active'` (blocking `pending`, `inactive`, and `suspended` accounts immediately upon status change).
9. **Prevention of Privilege Escalation & Self-Role Assignment:**
   - Whitelist editable fields explicitly in Pydantic request schemas (`RegisterRequest`, `ProfileUpdateRequest`, `UserUpdateRequest`).
   - Expose role transitions only on a dedicated `admin`-protected endpoint.
   - Enforce server-side guards against self-demotion, self-suspension, and disabling the last active `admin`.
10. **Audit Logging:** Record all security-sensitive mutations (logins/failures, registration approvals, role changes, status transitions, project/output approvals, archival) with actor ID, target ID, timestamp, and before/after values.
11. **Safe Handling of User Data:** Never expose private `student_applications` fields or user PII (`usn_or_employee_id`, private emails) to `anon` or unauthorized roles; escape all rendered user strings on the frontend (`escapeHtml`) to mitigate XSS; avoid storing long-lived secrets/JWTs in `localStorage` once live authentication is wired (prefer `HttpOnly; Secure; SameSite=Lax` cookies).

---

## Section 8 – Archiving and Audit Policy

In accordance with **Approved Decision 7**, AIAC enforces non-destructive lifecycle management:

- **User Suspension and Deactivation (`admin/users.html`):**
  - **Deactivated (`inactive`):** Reversible pause of access (e.g., graduated scholar, semester leave). Preserves all project attributions, outputs, and historical links.
  - **Suspended (`suspended`):** Administrative revocation of access due to policy or security reasons. Immediately blocks login and API access while keeping audit history intact.
  - Normal Admin Portal workflows **never** provide a "Delete User" button.
- **Application Archival:** Processed, rejected, or withdrawn applications in `student_applications` are marked with an archived/terminal status rather than deleted, preserving admissions metrics, duplicate-submission protection, and reviewer notes.
- **Soft Deletion for Content Entities:** Pods, projects, and outputs use soft archival flags (`is_archived` / `archived_at` / terminal status) when retired so citations, authorship (`output_authors`), and historical cohort records remain unbroken.
- **Audit History Preservation:** Audit logs (`role_audit_logs` / activity trail) are append-only from normal application routes. Neither `admin` nor `faculty` may edit or purge audit entries via the Admin Portal.
- **Restricted Permanent Deletion:** True hard deletion (e.g., verified GDPR/privacy erasure or test-data cleanup) is an exceptional administrative/engineering procedure outside the Admin Portal UI, requiring explicit multi-party authorization, legal/privacy review where applicable, and a permanent audit record of the erasure event.
- **Protection of Academic Records:** Published outputs and co-authorship records must remain attributable and tamper-resistant even after a contributor's account becomes `inactive`.

---

## Section 9 – Backend Integration Requirements

This section distinguishes **what already exists** in the repository from **what is proposed** for Member 1's upcoming implementation.

### Current Repository Baseline (Observed)

- **Existing (`backend/app/`):** FastAPI app entry (`main.py`), CORS/env config (`core/config.py`), Supabase connection helper (`database/connection.py`), and `POST /api/v1/applications/` (`routers/applications.py`) using `SUPABASE_SERVICE_ROLE_KEY`.
- **Existing (`backend/migrations/001_initial_schema.sql`):** 13 tables (`pods`, `milestone_definitions`, `resources`, `pod_resources`, `people`, `person_roles`, `person_pods`, `councils`, `projects`, `outputs`, `output_authors`, `updates`, `student_applications`) with RLS enabled. Currently, RLS write policies only check `(auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')`.
- **Existing (`assets/js/admin/`):** `admin-config.js` (`USE_MOCK: true`, placeholder `ENDPOINTS`), `admin-mock-data.js` (`ROLE_DEFINITIONS` using Title Case role keys and 25 fictional users), `users.js` (in-memory Phase 4 demo).
- **Not Yet Implemented in Backend:** Auth endpoints (`/auth/login`, `/auth/register`, `/auth/me`, `/auth/logout`, `/auth/refresh`), `users` / `pod_memberships` / `role_audit_logs` tables, Argon2 password hashing, JWT issuance/verification dependencies, pod-scoped RLS/authorization, and CRUD routers for users, pods, projects, outputs, people, and settings.

### Proposed Backend Requirements for Member 1

1. **Canonical Role & Status Vocabulary**
   - **Roles (API & DB):** `admin`, `faculty`, `pod_lead`, `scholar`, `student` (replace current mixed Title Case in `admin-mock-data.js` via a frontend display-label mapper; update `001_initial_schema.sql` RLS policies where `'pod_lead'` or scoped `'faculty'` rules apply).
   - **Account Statuses:** `active`, `pending`, `inactive`, `suspended`.
   - **Registration Categories (separate column):** `student_applicant`, `research_applicant`.
2. **Database Schema Additions (Proposed)**
   - `user_profiles` (or `users`): `id`, `auth_user_id`, `full_name`, `email` (citext/lowercase unique), `usn_or_employee_id` (unique nullable), `department`, `role`, `status`, `account_category`, `research_interests`, `terms_accepted`, `terms_accepted_at`, `created_at`, `updated_at`, `archived_at`.
   - `pod_memberships`: `(user_id, pod_id, membership_role, assigned_by, assigned_at)` — required to enforce Decision 2, 3, 4, 5, and 6 pod scoping on the server.
   - `application_reviews`: evaluation notes and recommendations from `faculty` and `pod_lead` separated from final `admin` decision fields.
   - `role_audit_logs`: immutable log of role changes, status transitions, and approvals.
3. **Reusable FastAPI Authorization Dependencies (Proposed)**
   - `get_current_active_user` — validates JWT, loads user from DB, rejects `status != 'active'`.
   - `require_roles(*allowed_roles)` — verifies `current_user.role in allowed_roles`.
   - `require_pod_access(pod_id)` — allows `admin`, or verifies `current_user` is assigned to `pod_id` via `pod_memberships`.
   - `require_self_or_roles(target_user_id, *roles)` — enforces ownership checks for `Profile` and own `Applications`.
4. **Protected API Endpoint Contracts (Proposed)**
   - Align `assets/js/admin/admin-config.js` with Member 1's routers:
     - `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh`
     - `GET /api/v1/users`, `POST /api/v1/users`, `GET /api/v1/users/{id}`, `PATCH /api/v1/users/{id}`, `PATCH /api/v1/users/{id}/role`, `PATCH /api/v1/users/{id}/status`
     - `GET/POST/PATCH /api/v1/applications`, `POST /api/v1/applications/{id}/review` (Faculty/Pod Lead recommendation), `POST /api/v1/applications/{id}/decision` (Admin final approval/rejection)
     - `GET/POST/PATCH /api/v1/pods/*`, `GET/POST/PATCH /api/v1/projects/*`, `POST /api/v1/projects/{id}/approve`
     - `GET/POST/PATCH /api/v1/outputs/*`, `POST /api/v1/outputs/{id}/approve`
     - `GET/POST/PATCH /api/v1/people/*`, `GET/PATCH /api/v1/profile/me`, `GET/PATCH /api/v1/settings`, `GET /api/v1/audit-logs`
5. **RLS Alignment in Supabase PostgreSQL**
   - Update `001_initial_schema.sql` (via a new migration, coordinating with Member 1) so `faculty` writes on `pods`, `projects`, and `outputs` are scoped via `pod_memberships` rather than unrestricted global `('admin', 'faculty')` writes, matching Decision 3.
   - Keep `student_applications` inaccessible to `anon` and `student` (except own records via authenticated FastAPI endpoints).
6. **Secure JWT / Token Handling**
   - Avoid storing JWT access/refresh tokens in `localStorage` as currently drafted in `admin-config.js` (`STORAGE_KEYS.ACCESS_TOKEN`). Prefer **`HttpOnly; Secure; SameSite=Lax` cookies** managed by FastAPI (with CSRF protection), or short-lived in-memory access tokens paired with an `HttpOnly` refresh cookie.
   - Keep `SUPABASE_SERVICE_ROLE_KEY` strictly on the FastAPI server (`backend/.env`).

---

## Section 10 – Team Responsibilities and Dependencies

| Team Member / Role | Scope of Responsibility | Integration Dependencies |
| :--- | :--- | :--- |
| **Member 1 (Backend & DB)** | FastAPI core, PostgreSQL/Supabase connection, schema migrations, RLS policies, Argon2 hashing, JWT issuance/validation, server-side RBAC dependencies, audit logging, and API contracts. | Must finalize canonical role/status enums (`admin`, `faculty`, `pod_lead`, `scholar`, `student`), `user_profiles` + `pod_memberships` schema, and `/api/v1/auth/me` contract before Member 2 disables `USE_MOCK`. |
| **Member 2 (Auth, RBAC & Admin Frontend)** | Login/registration UI (`auth/`), Admin Portal shell (`admin/`), User Management UI (`admin/users.html`), permission-aware navigation/UI rendering, and frontend-to-FastAPI service wiring. | Depends on Member 1's API endpoints, CORS/cookie setup, and OpenAPI schemas. Must never create duplicate backend services or treat UI guards as real security. |
| **Other Members (Members 3–5)** | Public pages and assigned research, pods, projects, outputs, people, and intake modules (frontend and/or module endpoints). | Must follow the canonical roles, pod-scoping rules, and approval workflows (Sections 3 & 6) when building `applications.html`, `pods.html`, `projects.html`, `outputs.html`, `people.html`, and corresponding routers. |

All cross-module integration must be coordinated through shared OpenAPI contracts with Member 1; no duplicate backend infrastructure should be created.

---

## Section 11 – Final Approved Decisions

**Status:** *Approved project policy – pending any further HOD/team-level changes.*

| # | Policy Area | Approved Decision Summary |
| :--- | :--- | :--- |
| **1** | **Faculty application permissions** | Faculty may review applications within assigned responsibilities and add notes/recommendations, but cannot grant final approval, activate accounts, or assign roles (`admin` only). |
| **2** | **Faculty user visibility** | Faculty do not have institution-wide user directory access; visibility is scoped to users in their assigned pods and relevant applicants. Cannot create, suspend, or role-edit users. |
| **3** | **Faculty research pod permissions** | Faculty manage only their assigned research pods (activities, projects, permitted info, outputs); cannot modify or delete unrelated pods. Admin retains institution-wide control. |
| **4** | **Pod Lead application permissions** | Pod Leads view applications targeting their assigned pod and add technical evaluation comments/recommendations only. Final approval and role assignment remain with `admin`. |
| **5** | **Pod Lead project creation** | Pod Leads may create project proposals within their assigned pod in `Proposed`/draft state; `faculty` or `admin` approval is required before activation. |
| **6** | **Scholar output submission** | Scholars submit output drafts for own research/assigned projects and edit own drafts before approval; Pod Leads/Faculty review; only authorized `faculty`/`admin` approve and publish. |
| **7** | **Archiving and deletion** | Normal Admin Portal operations never permanently delete users or applications; use suspension, deactivation, soft deletion, or archival while preserving academic and audit records. Permanent deletion is an exceptional, audited process. |

---

## Section 12 – Future Implementation Checklist

*For planning future phases only — none of the items below are implemented in this documentation phase.*

- [ ] **Backend RBAC Dependencies:** Implement `get_current_active_user`, `require_roles`, `require_pod_access`, and ownership dependencies in FastAPI.
- [ ] **API Authorization:** Protect all `/api/v1/*` routes, strip/reject client-supplied role/status fields on registration and profile updates, and enforce server-side self-demotion and last-admin guards.
- [ ] **Pod-Scoped Access:** Add `pod_memberships` schema and enforce pod-level filtering in both FastAPI services and PostgreSQL RLS policies (updating global `faculty` rules in `001_initial_schema.sql`).
- [ ] **Application Review Workflow:** Separate `faculty`/`pod_lead` recommendation endpoints from `admin` final approval, activation, and role-assignment endpoints.
- [ ] **Project Approval Workflow:** Implement `Proposed` → `Active` state machine restricting proposal creation to `pod_lead`/`faculty`/`admin` and activation to `faculty` (assigned pod) or `admin`.
- [ ] **Output Publication Workflow:** Implement `Draft`/`Proposed` → `Published` workflow allowing scholar draft edits only pre-approval and restricting publication to authorized `faculty`/`admin`.
- [ ] **Audit Logging:** Implement append-only PostgreSQL `role_audit_logs` capturing actor, target, action, old/new state, and timestamp for all governance mutations.
- [ ] **Security Testing:** Write automated `pytest` tests verifying 401/403 responses for privilege escalation attempts, cross-pod access, pending/suspended users, and self-demotion.
- [ ] **Frontend Permission-Aware Navigation:** Align `admin-mock-data.js` / `admin-config.js` to canonical lowercase role IDs, hydrate current user state from `/api/v1/auth/me`, and conditionally render Admin Portal links and actions for UX clarity (clearly documented as UX only).
- [ ] **Integration Testing:** Perform end-to-end verification across `auth/login.html`, `auth/register.html`, `admin/users.html`, and live FastAPI + Supabase PostgreSQL endpoints.
