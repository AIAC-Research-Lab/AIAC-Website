"""
Centralized domain exceptions and HTTP error mapping for AIAC Backend.
Prevents leaking internal database errors, stack traces, or credentials.
"""

import logging
from typing import Any, Dict, Optional

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError

logger = logging.getLogger("aiac.exceptions")


class AppError(Exception):
    """Base application error mapped to a safe HTTP status code and message."""

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    error_code: str = "internal_error"

    def __init__(
        self,
        message: str,
        status_code: Optional[int] = None,
        error_code: Optional[str] = None,
        headers: Optional[Dict[str, str]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code
        self.headers = headers or {}


class BadRequestError(AppError):
    status_code = status.HTTP_400_BAD_REQUEST
    error_code = "bad_request"


class UnauthorizedError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    error_code = "unauthorized"

    def __init__(self, message: str = "Authentication required.") -> None:
        super().__init__(
            message=message,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    error_code = "forbidden"


class ResourceNotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    error_code = "not_found"


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    error_code = "conflict"


class PayloadTooLargeError(AppError):
    status_code = status.HTTP_413_CONTENT_TOO_LARGE
    error_code = "payload_too_large"


class UnsupportedMediaTypeError(AppError):
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    error_code = "unsupported_media_type"


class DomainValidationError(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    error_code = "validation_error"


class ConfigurationError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    error_code = "configuration_error"


class ExternalServiceError(AppError):
    status_code = status.HTTP_502_BAD_GATEWAY
    error_code = "external_service_error"


def translate_postgrest_error(
    exc: APIError,
    *,
    conflict_message: str = "A conflicting record already exists.",
    foreign_key_message: str = "Referenced resource does not exist or restricts this operation.",
    foreign_key_is_conflict: bool = False,
) -> AppError:
    """
    Translate a PostgREST / PostgreSQL APIError into a safe domain AppError
    without exposing raw database details.
    """
    code = getattr(exc, "code", None)
    logger.warning("PostgREST API error encountered (code=%s).", code)

    if code == "42703":
        return ConfigurationError(
            "The database schema is out of date. Apply the latest backend migrations."
        )
    if code == "23505":
        return ConflictError(conflict_message)
    if code == "23503":
        if foreign_key_is_conflict:
            return ConflictError(foreign_key_message)
        return ResourceNotFoundError(foreign_key_message)
    if code in ("23514", "22P02", "23502"):
        return DomainValidationError("Submitted data violates database constraints.")
    if code == "42501":
        return ForbiddenError("You do not have permission to perform this operation.")
    if code == "PGRST116":
        return ResourceNotFoundError("Requested record was not found.")

    return ExternalServiceError("Database operation failed. Please try again later.")


def register_exception_handlers(app: FastAPI) -> None:
    """Register centralized exception handlers on the FastAPI application."""

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        logger.debug("Request validation failed for %s", _request.url.path)
        errors = [
            {
                "loc": error.get("loc", ()),
                "msg": error.get("msg", "Invalid request."),
                "type": error.get("type", "value_error"),
            }
            for error in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={"detail": errors},
        )

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        content: Dict[str, Any] = {
            "detail": exc.message,
            "error_code": exc.error_code,
        }
        return JSONResponse(
            status_code=exc.status_code,
            content=content,
            headers=exc.headers or None,
        )

    @app.exception_handler(APIError)
    async def handle_postgrest_api_error(
        _request: Request, exc: APIError
    ) -> JSONResponse:
        app_error = translate_postgrest_error(exc)
        return JSONResponse(
            status_code=app_error.status_code,
            content={
                "detail": app_error.message,
                "error_code": app_error.error_code,
            },
            headers=app_error.headers or None,
        )

    @app.exception_handler(RuntimeError)
    async def handle_runtime_error(_request: Request, exc: RuntimeError) -> JSONResponse:
        msg = str(exc)
        if "not configured" in msg.lower() or "missing" in msg.lower():
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={
                    "detail": "Backend database or storage service is not configured.",
                    "error_code": "configuration_error",
                },
            )
        logger.error("Unhandled runtime error: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "An internal server error occurred.",
                "error_code": "internal_error",
            },
        )
