import logging
import time
import uuid
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from iris_api.core.config import get_settings
from iris_api.core.errors import DomainError
from iris_api.core.logging import configure_logging
from iris_api.modules.assessment.router import router as assessment_router
from iris_api.modules.auth.account import router as account_router
from iris_api.modules.auth.router import router as auth_router
from iris_api.modules.content.router import router as content_router
from iris_api.modules.examination.router import router as examination_router
from iris_api.modules.health.router import router as health_router
from iris_api.modules.insights.router import router as insights_router
from iris_api.modules.intelligence.router import router as intelligence_router
from iris_api.modules.monitor.router import router as monitor_router
from iris_api.modules.reports.router import router as reports_router

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("iris.http")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http_client = httpx.AsyncClient(
        headers={"Accept": "application/json"},
        follow_redirects=False,
        trust_env=False,
    )
    app.state.intelligence_rate_buckets = defaultdict(deque)
    try:
        yield
    finally:
        await app.state.http_client.aclose()


app = FastAPI(
    title="IRIS API",
    version="0.1.0",
    description="Backend-owned content and preliminary-screening infrastructure for IRIS.",
    openapi_url="/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[str(origin).rstrip("/") for origin in settings.api_cors_origins],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Request-ID",
        "X-CSRF-Token",
        "X-IRIS-Device-Fingerprint",
    ],
)


@app.middleware("http")
async def request_logging(request: Request, call_next: Any):
    request_id = request.headers.get("x-request-id")
    if not request_id or len(request_id) > 80 or not request_id.isascii():
        request_id = str(uuid.uuid4())
    request.state.request_id = request_id
    started = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    matched_route = request.scope.get("route")
    route_template = getattr(matched_route, "path", "unmatched")
    logger.info(
        "request completed",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": route_template,
            "status_code": response.status_code,
            "duration_ms": round((time.perf_counter() - started) * 1000, 2),
        },
    )
    return response


@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": exc.code,
                "message": exc.message,
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "The request did not match the API contract.",
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        },
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error(
        "unhandled API error",
        extra={
            "request_id": getattr(request.state, "request_id", "unknown"),
            "error_type": type(exc).__name__,
        },
    )
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "The request could not be completed.",
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        },
    )


app.include_router(health_router)
app.include_router(auth_router, prefix="/api/v1")
app.include_router(account_router, prefix="/api/v1")
app.include_router(assessment_router, prefix="/api/v1")
app.include_router(content_router, prefix="/api/v1")
app.include_router(examination_router, prefix="/api/v1")
app.include_router(insights_router, prefix="/api/v1")
app.include_router(intelligence_router, prefix="/api/v1")
app.include_router(monitor_router, prefix="/api/v1")
app.include_router(reports_router, prefix="/api/v1")
