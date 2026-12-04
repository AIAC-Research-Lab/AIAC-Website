# AIAC Research Lab Website - Backend

Backend API service for the **Advanced Intelligence and Applied Computing (AIAC)** research initiative at BMSIT, Department of CSE.

Built using **FastAPI, Python, and Supabase PostgreSQL**.

---

## 1. Project Overview

The backend provides the API and database foundation for the AIAC Research Lab website.

Current responsibilities include:

- Supabase database integration
- Student application submission
- Application validation and duplicate protection
- Database access control using Row Level Security (RLS)
- Health and root endpoints
- Automated backend tests

The backend follows a modular structure using routers, schemas, services, and database connection helpers.

## 2. Project Structure

```text
backend/
├── app/
│   ├── main.py
│   ├── core/
│   │   └── config.py
│   ├── database/
│   │   └── connection.py
│   ├── models/
│   ├── schemas/
│   │   └── application.py
│   ├── routers/
│   │   └── applications.py
│   └── services/
│       └── application_service.py
├── migrations/
│   └── 001_initial_schema.sql
├── tests/
│   ├── test_health.py
│   ├── test_application_validation.py
│   └── test_application_api.py
├── .env.example
├── requirements.txt
└── README.md
```

## 3. Prerequisites

- Python 3.10 or later
- Supabase project credentials
- Git
- VS Code or another code editor

## 4. Getting Started

### Step 1: Open the backend directory

From the repository root:

```powershell
cd backend
```

### Step 2: Create a virtual environment

For a fresh installation:

```powershell
python -m venv venv
```

### Step 3: Activate the virtual environment

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Windows Command Prompt:

```cmd
venv\Scripts\activate.bat
```

macOS/Linux:

```bash
source venv/bin/activate
```

### Step 4: Install dependencies

```powershell
python -m pip install -r requirements.txt
```

### Step 5: Configure environment variables

Copy the example file:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and configure the required values:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

Use the appropriate development or deployment project credentials.

**Security requirements:**

- Never commit `.env` to Git.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code.
- Never share service-role credentials publicly.
- Use the service-role client only in trusted backend operations.

The service-role key bypasses normal RLS restrictions. Handle it carefully.

## 5. Running the Backend

Make sure the virtual environment is activated and you are inside `backend/`.

Run:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend will be available at:

```text
http://127.0.0.1:8000
```

### Interactive API documentation

- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- Root endpoint: http://127.0.0.1:8000/
- Health endpoint: http://127.0.0.1:8000/health

Stop the development server using `Ctrl + C`.

## 6. Current API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Backend information |
| GET |Get-ChildItem app -Recurse -File