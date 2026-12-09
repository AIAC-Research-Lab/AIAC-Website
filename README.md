# AIAC Research Lab Website

Official website for the **Advanced Intelligence and Applied Computing (AIAC)** research initiative at BMSIT, Department of CSE.

The website showcases research activities, research pods, projects, publications, team members, and student opportunities across areas such as Kannada NLP, edge computer vision, and video analytics.

## 1. Project Overview

The AIAC Research Lab Website provides a central platform to explore the lab's research activities and information.

### Website sections

- Home
- Research
- Research Pods
- Pod Details
- People
- Projects
- Publications
- Research Outputs
- Updates
- Contact
- Student Application Form

## 2. Technologies Used

### Frontend
- HTML
- CSS
- JavaScript

### Backend
- Python
- FastAPI
- Uvicorn

### Database
- Supabase
- PostgreSQL
- Row Level Security (RLS)

## 3. Project Structure

```text
AIAC-Website/
├── assets/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── migrations/
│   ├── tests/
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
├── application.html
├── contact.html
├── index.html
├── intake.html
├── outputs.html
├── people.html
├── pod-detail.html
├── pod.html
├── pods.html
├── projects.html
├── publications.html
├── reproducibility.html
├── research.html
├── updates.html
├── .gitignore
└── README.md
```

## 4. Backend Features

The backend currently provides:

- Supabase PostgreSQL integration
- Student application submission API
- Contact message submission API
- Published Updates, Events, and Announcements API
- Application input validation
- Duplicate application protection
- Database Row Level Security (RLS)
- Health and root endpoints
- Automated backend tests

For backend installation, configuration, API documentation, and testing instructions, see [`backend/README.md`](backend/README.md).

The Updates page reads published entries from Supabase. Contact messages and student applications are submitted through FastAPI; database credentials are never sent to the browser.

## 5. Running the Backend Locally

Open PowerShell from the project root:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Configure your Supabase credentials in `backend/.env`.
For deployment, set `window.AIAC_API_BASE_URL` before loading the API helper when the backend is hosted on a different origin. Main-site pages also support the `aiac-api-base-url` meta tag; the admin API configuration uses the same window override.

Start the API:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

API documentation:

- Swagger: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

## 6. Running Backend Tests

From the `backend` directory:

```powershell
python -m unittest discover -s tests -v
```

## 7. Security

- Environment variables and credentials must remain private.
- The Supabase service-role key must only be used by trusted backend code.
- Never expose private database credentials in frontend code.
- Contact messages and student applications are private and protected by Row Level Security (RLS).
- Set `ALLOWED_ORIGINS` to the exact deployed frontend origin before production use.

## 8. Deployment preparation

Apply the SQL files in `backend/migrations/` in order using the Supabase SQL Editor or your approved migration process. Configure `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `ALLOWED_ORIGINS` in the backend deployment environment; never put these credentials in frontend files.

Start the production API with `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (set `PORT` in the hosting environment) and serve the frontend and API through HTTPS. Deployment requires a configured Supabase project and the migrations applied. This repository setup does not deploy services or access live database credentials.

## 9. Project Status

The website includes static research and people pages, API-backed projects and outputs, a database-backed Updates feed, student applications, and contact submissions. Apply the documented migrations and configure Supabase and CORS before using the backend in a deployed environment.

---

**AIAC Research Lab**
Advanced Intelligence and Applied Computing
BMSIT, Department of CSE