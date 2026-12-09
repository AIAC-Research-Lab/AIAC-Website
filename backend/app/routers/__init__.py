"""
API Routers Package.

This package contains modular APIRouters for each feature area.
Routers are registered in `app/main.py` using `app.include_router(...)`.
"""

from app.routers.applications import router as applications_router
from app.routers.contact import router as contact_router
from app.routers.output_authors import router as output_authors_router
from app.routers.outputs import router as outputs_router
from app.routers.projects import router as projects_router
from app.routers.updates import router as updates_router
from app.routers.uploads import router as uploads_router

__all__ = [
    "applications_router",
    "contact_router",
    "projects_router",
    "outputs_router",
    "output_authors_router",
    "uploads_router",
    "updates_router",
]
