# AIAC Research Lab Website - Backend

Backend API service for the **Advanced Intelligence and Applied Computing (AIAC)** research initiative at BMSIT, Department of CSE.

Built using **Python, FastAPI, and Supabase PostgreSQL**.

## 1. Overview

The backend provides the API and database foundation for the AIAC Research Lab website.

Current functionality:

- Supabase PostgreSQL integration
- Student application submission
- Contact message submission with validation and honeypot spam protection
- Public listing of published updates, events, and announcements
- Input validation and duplicate application protection
- Research Projects CRUD, search, filtering, sorting, and pagination (`public.projects`)
- Publications & Research Outputs CRUD, filtering, sorting, and pagination (`public.outputs`)
- Publication Author Management (`public.output_authors` + `public.people`)
- Secure PDF research paper & technical report upload via Supabase Storage
- Database access control using Row Level Security (RLS) and Supabase Auth role verification
- Root and health endpoints
- Automated backend tests

The application follows a modular structure using routers, schemas, services, and database connection helpers.

## 2. Project Structure

```text
backend/
├── app/
│   ├── main.py
│   ├── core/
│   │   ├── auth.py
│   │   ├── config.py
│   │   └── exceptions.py
│   ├── database/
│   │   └── connection.py
│   ├── models/
│   │   └── __init__.py
│   ├── routers/
│   │   ├── applications.py
│   │   ├── contact.py
│   │   ├── output_authors.py
│   │   ├── outputs.py
│   │   ├── projects.py
│   │   ├── updates.py
│   │   └── uploads.py
│   ├── schemas/
│   │   ├── application.py
│   │   ├── common.py
│   │   ├── contact.py
│   │   ├── output.py
│   │   ├── output_author.py
│   │   ├── project.py
│   │   ├── update.py
│   │   └── upload.py
│   ├── services/
│   │   ├── application_service.py
│   │   ├── contact_service.py
│   │   ├── output_author_service.py
│   │   ├── output_service.py
│   │   ├── project_service.py
│   │   ├── storage_service.py
│   │   └── update_service.py
│   └── utils/
│       ├── output_status.py
│       └── slug.py
├── docs/
│   ├── member4_test_seed.sql
│   └── research_pdfs_storage_policies_review.sql
├── migrations/
│   ├── 001_initial_schema.sql
│   └── 002_contact_and_published_updates.sql
├── tests/
│   ├── fake_supabase.py
│   ├── test_health.py
│   ├── test_application_validation.py
│   ├── test_application_api.py
│   ├── test_contact_api.py
│   ├── test_core_config_and_exceptions.py
│   ├── test_projects_api.py
│   ├── test_outputs_api.py
│   ├── test_output_authors_api.py
│   ├── test_storage_uploads_api.py
│   └── test_updates_api.py
├── .env.example
├── requirements.txt
└── README.md
```

## 3. Technologies

- Python 3.10+
- FastAPI
- Uvicorn
- Supabase Python Client
- PostgreSQL
- python-dotenv
- psycopg2-binary

## 4. Database

The initial migration creates 13 tables. Migration `002_contact_and_published_updates.sql` adds the private `contact_messages` table and a publication flag to `updates`.

- pods
- milestone_definitions
- resources
- pod_resources
- people
- person_roles
- person_pods
- councils
- projects
- outputs
- output_authors
- updates
- student_applications
- contact_messages

Row Level Security (RLS) is enabled on all tables.

The `student_applications` table contains private application information. Its access is restricted through database policies. The backend uses a service-role client for application submission.
The `contact_messages` table is private: `PUBLIC`, `anon`, and `authenticated` receive no table privileges or RLS policies; only trusted backend operations use the service-role client. The public Updates API returns only rows where `is_published = true`.

The service-role key must remain private and must never be exposed in frontend code or committed to Git.

Apply migrations in numerical order using the Supabase SQL Editor or your approved migration process. Migration `002` must be applied before using the Contact or Updates endpoints.

## 5. Installation

### Prerequisites

- Python 3.10 or later
- Git
- Supabase project credentials

### Step 1: Open the backend folder

```powershell
cd backend
```

### Step 2: Create a virtual environment

```powershell
python -m venv venv
```

### Step 3: Activate the environment

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### Step 4: Install dependencies

```powershell
python -m pip install -r requirements.txt
```

### Step 5: Configure environment variables

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure the following values inside `backend/.env`:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Optional: Required only when using PDF upload endpoints (private bucket required)
SUPABASE_STORAGE_BUCKET=research-pdfs
SUPABASE_STORAGE_PUBLIC=false
SUPABASE_SIGNED_URL_TTL_SECONDS=3600
MAX_PDF_UPLOAD_BYTES=20971520
```

Use your own Supabase project credentials. Never commit the actual `.env` file.

## 6. Running the Backend

From the `backend` directory, with the virtual environment activated:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API will be available at:

`http://127.0.0.1:8000`

### API documentation

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

Stop the server using `Ctrl + C`.

## 7. API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | Returns API information |
| GET | `/health` | Public | Returns backend status and Supabase configuration indicator |
| POST | `/api/v1/applications/` | Public | Submits a student application |
| POST | `/api/v1/contact` | Public | Submits a private contact message |
| GET | `/api/v1/updates` | Public | Lists published updates, events, and announcements |
| POST | `/api/v1/projects` | Admin / Faculty | Create a research project |
| GET | `/api/v1/projects` | Public | List/search/filter/paginate projects |
| GET | `/api/v1/projects/{project_id}` | Public | Get a project by UUID |
| GET | `/api/v1/projects/slug/{slug}` | Public | Get a project by slug |
| PUT | `/api/v1/projects/{project_id}` | Admin / Faculty | Fully update a project |
| PATCH | `/api/v1/projects/{project_id}` | Admin / Faculty | Partially update a project |
| DELETE | `/api/v1/projects/{project_id}` | Admin / Faculty | Delete a project (`ON DELETE SET NULL` on outputs) |
| GET | `/api/v1/projects/{project_id}/outputs` | Public | List outputs belonging to a project |
| POST | `/api/v1/outputs` | Admin / Faculty | Create a publication or research output |
| GET | `/api/v1/outputs` | Public | List/search/filter/sort/paginate outputs |
| GET | `/api/v1/outputs/{output_id}` | Public | Get an output by UUID (includes authors & links) |
| GET | `/api/v1/outputs/slug/{slug}` | Public | Get an output by slug |
| PUT | `/api/v1/outputs/{output_id}` | Admin / Faculty | Fully update an output |
| PATCH | `/api/v1/outputs/{output_id}` | Admin / Faculty | Partially update an output |
| DELETE | `/api/v1/outputs/{output_id}` | Admin / Faculty | Delete an output (`ON DELETE CASCADE` on `output_authors`) |
| POST | `/api/v1/outputs/{output_id}/authors` | Admin / Faculty | Add one or multiple authors to an output |
| GET | `/api/v1/outputs/{output_id}/authors` | Public | List ordered authors for an output |
| PUT | `/api/v1/outputs/{output_id}/authors` | Admin / Faculty | Replace complete author list safely |
| PATCH | `/api/v1/outputs/{output_id}/authors/reorder` | Admin / Faculty | Update author ordering safely |
| DELETE | `/api/v1/outputs/{output_id}/authors/{person_id}` | Admin / Faculty | Remove an author from an output |
| GET | `/api/v1/people/{person_id}/outputs` | Public | List all outputs authored by a researcher |
| POST | `/api/v1/outputs/{output_id}/upload-pdf` | Admin / Faculty | Upload PDF paper/report to private `research-pdfs` bucket (`signed_url` returned only when `status == "published"`) |
| GET | `/api/v1/outputs/{output_id}/pdf` | Public | Retrieve short-lived signed URL (or external link) for `published` outputs; returns `403` for all other statuses |

`GET /api/v1/updates` returns `{ "items": [...], "total": n }`. It accepts an optional `category` (`Research Update`, `Engineering Update`, `Workshop`, `Event`, `Announcement`, or `Milestone`) and a `limit` from 1 to 100. Unpublished rows are excluded by both the query and RLS.

`POST /api/v1/contact` accepts `name`, `email`, `subject`, and `message`. The hidden `website` honeypot field is optional and must remain empty. A successful request returns `201 Created`; invalid requests return `422`, and unavailable database configuration returns `503`. The endpoint stores only validated fields and never returns stored contact details. Deployment-level rate limiting or a managed CAPTCHA can be added if the site experiences automated abuse.

### Application submission responses

- `201 Created`: Application submitted successfully.
- `409 Conflict`: Duplicate USN or email.
- `422 Unprocessable Entity`: Request validation failed.
- `500 Internal Server Error`: Unexpected submission failure.

A successful application response contains:

- `message`
- `application_ref`
- `submitted_at`

The application reference is generated by the backend.

### Research Projects & Publications Examples

#### Create Project (`POST /api/v1/projects`)

Request:

```json
{
  "title": "Kannada Morphological Tokenizer",
  "pod_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1",
  "status": "Active",
  "objective": "Develop standardized morphological tokenization for Kannada corpora.",
  "tech_stack": ["PyTorch", "Hugging Face", "spaCy"],
  "cycle": "Cycle 2026.1",
  "code_url": "https://github.com/aiac-lab/kannada-tokenizer"
}
```

Response (`201 Created`):

```json
{
  "id": "1d4c9c38-88f2-4a4e-8d9d-0b4c1f7e1234",
  "slug": "kannada-morphological-tokenizer",
  "title": "Kannada Morphological Tokenizer",
  "pod_id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1",
  "status": "Active",
  "objective": "Develop standardized morphological tokenization for Kannada corpora.",
  "tech_stack": ["PyTorch", "Hugging Face", "spaCy"],
  "cycle": "Cycle 2026.1",
  "code_url": "https://github.com/aiac-lab/kannada-tokenizer",
  "report_url": null,
  "demo_url": null,
  "created_at": "2026-04-01T10:00:00+00:00",
  "updated_at": "2026-04-01T10:00:00+00:00",
  "pod": {
    "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1",
    "slug": "pod-01",
    "number": "01",
    "badge": "POD 01",
    "name": "Regional NLP & Indic LLMs"
  },
  "links": {
    "code": "https://github.com/aiac-lab/kannada-tokenizer",
    "report": null,
    "demo": null
  }
}
```

#### Create Output (`POST /api/v1/outputs`)

Allowed `type` values: `Publications`, `Preprints`, `Technical Reports`, `Benchmark Reports`, `Posters`, `Demos`, `Open Source Releases`.

```json
{
  "project_id": "1d4c9c38-88f2-4a4e-8d9d-0b4c1f7e1234",
  "type": "Technical Reports",
  "title": "AIAC-TR-2026-01: Baseline Evaluation of Kannada Corpora",
  "authors_display": "Darshan K., Aditi S.",
  "display_date": "February 2026",
  "published_date": "2026-02-15",
  "status": "published",
  "summary": "Empirical analysis comparing subword segmentation baselines.",
  "code_url": "https://github.com/aiac-lab/kannada-tokenizer"
}
```

#### Add Authors (`POST /api/v1/outputs/{output_id}/authors`) & Reorder (`PATCH .../authors/reorder`)

```json
{
  "authors": [
    { "person_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1", "author_order": 1 },
    { "person_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2", "author_order": 2 }
  ]
}
```

#### Example API Calls

```powershell
# List active projects in Pod 01
curl.exe "http://127.0.0.1:8000/api/v1/projects?pod_slug=pod-01&status=Active&page=1&limit=10"

# Create a project as authenticated admin/faculty
curl.exe -X POST "http://127.0.0.1:8000/api/v1/projects" `
  -H "Authorization: Bearer <SUPABASE_ACCESS_TOKEN>" `
  -H "Content-Type: application/json" `
  -d "{\"title\":\"Indic Sentiment Baseline\",\"pod_id\":\"<POD_UUID>\",\"status\":\"Proposed\",\"objective\":\"Baseline evaluation.\",\"tech_stack\":[\"PyTorch\"],\"cycle\":\"Cycle 2026.1\"}"

# Upload a PDF paper to an output
curl.exe -X POST "http://127.0.0.1:8000/api/v1/outputs/<OUTPUT_UUID>/upload-pdf" `
  -H "Authorization: Bearer <SUPABASE_ACCESS_TOKEN>" `
  -F "file=@./paper.pdf;type=application/pdf"
```

## 8. Authentication, Authorization & Supabase Storage Configuration

### Authentication & RLS Behavior

- **Public reads (`GET`)**: Use the `anon` Supabase client (`get_supabase_client`) and respect public `SELECT` RLS policies on `projects`, `outputs`, `output_authors`, `pods`, and `people`.
- **Authenticated writes (`POST`, `PUT`, `PATCH`, `DELETE`)**: Require `Authorization: Bearer <supabase_access_token>`. The backend verifies the JWT via Supabase Auth (`auth.get_user(token)`), inspects server-managed `app_metadata.role` (`admin` or `faculty` only; `user_metadata` is ignored), and executes database mutations using a user-scoped client (`get_supabase_user_client`) so PostgreSQL RLS policies are enforced end-to-end.

### Supabase Storage Requirements (Administrator Setup)

The backend does **not** automatically create buckets and strictly enforces **private** Storage mode (`SUPABASE_STORAGE_PUBLIC=true` is rejected with `503 Service Unavailable`). Signed PDF URLs are only generated when `outputs.status == "published"` (all other statuses receive `403 Forbidden` on `GET /api/v1/outputs/{output_id}/pdf`, and draft uploads return `signed_url: null`). Before using `/api/v1/outputs/{output_id}/upload-pdf`, the Supabase administrator must:

1. Create a **private** Storage bucket named `research-pdfs` (with 20 MiB limit and `application/pdf` MIME restriction; see [research_pdfs_storage_policies_review.sql](docs/research_pdfs_storage_policies_review.sql)).
2. Configure Storage RLS policies on `storage.objects` allowing `SELECT`/`INSERT`/`UPDATE`/`DELETE` only for authenticated users with `(auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'faculty')` and zero `anon` policies.
3. Keep `SUPABASE_STORAGE_PUBLIC=false` and configure `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` so `outputs.pdf_url` stores the non-expiring canonical authenticated object URL and `GET /api/v1/outputs/{output_id}/pdf` issues short-lived signed URLs on demand using `SUPABASE_SIGNED_URL_TTL_SECONDS`.

### Live Supabase Testing Instructions & Integration Checklist

Once `backend/.env` is populated with live `AIAC-Research-Lab-Dev` credentials (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=research-pdfs`, `SUPABASE_STORAGE_PUBLIC=false`):

1. **Start Backend & Verify Health:**
   ```powershell
   python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   curl.exe "http://127.0.0.1:8000/health"
   ```
   Confirm `"database_configured": true`.
2. **Verify Public Read Endpoints:**
   - `GET /api/v1/projects` and `GET /api/v1/outputs` return HTTP `200` (and unpublished outputs return `pdf_url: null`).
3. **Verify Auth & Role Enforcement:**
   - Unauthenticated `POST /api/v1/projects` returns `401`.
   - Student-role JWT (`app_metadata.role = "student"`) returns `403`.
   - Admin/faculty JWT (`app_metadata.role` in `{"admin", "faculty"}`) succeeds (`201`).
4. **Verify Private PDF Upload & Published-Only Signing:**
   - Upload a PDF to a `status = "draft"` output → `200`, `signed_url: null`, `expires_in: null`.
   - `GET /api/v1/outputs/{draft_id}/pdf` → `403 Forbidden`.
   - Update output status to `"published"`, then call `GET /api/v1/outputs/{id}/pdf` → `200` with working time-limited signed URL (`access_mode: "private"`).
5. **Verify Frontend Integration (`projects.html` & `outputs.html`):**
   - Serve the root directory (`python -m http.server 5501 --bind 127.0.0.1`) and open `http://127.0.0.1:5501/projects.html`, `outputs.html`, and `publications.html` with zero JS console errors.

### Production configuration

- Set `ALLOWED_ORIGINS` to the exact HTTPS origin(s) serving the frontend; do not use wildcards.
- If frontend and backend share an origin behind a reverse proxy, the frontend API helper uses that origin. For a separate backend origin, set `window.AIAC_API_BASE_URL` before loading `assets/js/api-config.js` or configure the `aiac-api-base-url` meta tag.
- Keep all Supabase keys, including `SUPABASE_SERVICE_ROLE_KEY`, in the backend hosting environment only.
- Apply all migration files in order before starting the API.
- Run the API with `uvicorn app.main:app --host 0.0.0.0 --port $PORT` in production. Set `PORT` in the hosting environment and terminate TLS at the hosting platform or trusted reverse proxy.
- Serve the static frontend through HTTPS. The `AIAC_API_BASE_URL` override is public configuration only and must never contain a Supabase key.

## 9. Running Tests

The project uses Python's built-in `unittest` framework. All unit and API tests use an in-memory Supabase test double (`tests/fake_supabase.py`) and never modify production database records.

From the backend directory:

```powershell
python -m unittest discover -s tests -v
```

The test suite covers:

- Root and health endpoints (`test_health.py`)
- Student application validation and API (`test_application_validation.py`, `test_application_api.py`)
- Contact validation, persistence, honeypot spam protection, database failures, and private migration policy (`test_contact_api.py`)
- Published Updates filtering, response schema, and database failure behavior (`test_updates_api.py`)
- CORS preflight and invalid route status codes (`test_health.py`)
- Research Projects CRUD, filtering, pagination, slug uniqueness, and RBAC (`test_projects_api.py`)
- Research Outputs CRUD, filtering, date sorting, and cascade deletion (`test_outputs_api.py`)
- Publication Author Management, ordering, safe replacement, and person lookup (`test_output_authors_api.py`)
- PDF upload validation, path traversal prevention, size limits, rollback, and signed/public URL strategies (`test_storage_uploads_api.py`)

## 10. Security Notes

- Keep `.env` private.
- Never commit Supabase credentials.
- Never expose the service-role key in frontend code.
- Use the service-role client only in trusted backend operations.
- Maintain RLS policies to restrict database access.
- Use appropriate CORS origins when deploying.
- Public contact submission uses field limits and a honeypot; configure hosting-level rate limiting or a managed challenge if abuse requires stronger controls.

## 11. Project Status

The backend includes Supabase integration, student and contact submissions, published updates, Research Projects CRUD, Publications & Research Outputs management, Publication Author Management, private Supabase Storage PDF uploads, database security policies, and automated tests.

---

**AIAC Research Lab Website**
Advanced Intelligence and Applied Computing
BMSIT, Department of CSE