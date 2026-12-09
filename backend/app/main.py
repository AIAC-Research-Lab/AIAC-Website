"""
AIAC Research Lab Website - Main FastAPI Application.
Entry point for the backend service.
"""

from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.routers.applications import router as applications_router
from app.routers.contact import router as contact_router
from app.routers.output_authors import router as output_authors_router
from app.routers.outputs import router as outputs_router
from app.routers.projects import router as projects_router
from app.routers.updates import router as updates_router
from app.routers.uploads import router as uploads_router

# Initialize the FastAPI application
app = FastAPI(
    title=settings.PROJECT_NAME,
    description=settings.PROJECT_DESCRIPTION,
    version=settings.API_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

register_exception_handlers(app)

# Configure CORS (Cross-Origin Resource Sharing)
# Allowed origins are loaded from environment variables (ALLOWED_ORIGINS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/", tags=["Root"])
def root():
    """
    Root endpoint providing API information and documentation links.
    """
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.API_VERSION,
        "environment": settings.ENVIRONMENT,
        "docs_url": "/docs",
        "health_url": "/health",
        "message": "Welcome to the AIAC Research Lab Backend API.",
    }


@app.get("/health", tags=["Health"])
def health_check():
    """
    Health check endpoint to confirm that the backend server is running.
    Returns status confirmation and current server timestamp.
    """
    return {
        "status": "healthy",
        "message": "AIAC Backend is running smoothly",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "database_configured": settings.is_supabase_configured,
    }


# ==============================================================================
app.include_router(applications_router)
app.include_router(contact_router)
app.include_router(projects_router)
app.include_router(outputs_router)
app.include_router(output_authors_router)
app.include_router(updates_router)
app.include_router(uploads_router)
# ==============================================================================
# When new modules are added, import and register their routers here:
#
# from app.routers import auth, faculty, projects, publications, contact
#
# app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
# app.include_router(faculty.router, prefix="/api/v1/faculty", tags=["Faculty"])
# app.include_router(projects.router, prefix="/api/v1/projects", tags=["Projects"])
# app.include_router(publications.router, prefix="/api/v1/publications", tags=["Publications"])
# app.include_router(contact.router, prefix="/api/v1/contact", tags=["Contact"])
# ==============================================================================
