from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.agents import router as agents_router
from app.api.auth import router as auth_router
from app.api.dashboard import router as dashboard_router
from app.api.exports import router as exports_router
from app.api.notifications import router as notifications_router
from app.api.projects import router as projects_router
from app.api.research import router as research_router
from app.api.settings_api import router as settings_router
from app.api.workspaces import router as workspaces_router
from app.core.cache import cache_service
from app.core.config import settings
from app.core.exceptions import AikdapError
from app.core.http import http_client
from app.core.logging import configure_logging, get_logger
from app.core.rate_limit import RateLimitMiddleware
from app.db.database import close_db, init_db
from app.services.run_registry import run_registry

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("startup", app=settings.APP_NAME, environment=settings.ENVIRONMENT)
    await init_db()
    logger.info(
        "llm.status",
        provider=settings.LLM_PROVIDER,
        configured=settings.llm_configured,
    )
    yield
    # Shutdown — let in-flight research runs wind down before the process exits.
    logger.info("shutdown.begin")
    await run_registry.shutdown()
    await http_client.close()
    await cache_service.close()
    await close_db()
    logger.info("shutdown.complete")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI Knowledge Discovery and Analytics Platform API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
    allow_methods=settings.CORS_ALLOW_METHODS,
    allow_headers=settings.CORS_ALLOW_HEADERS,
)

# Rate limiting — protects both the API and, transitively, the free upstream
# research APIs from a caller hammering /research-sessions.
app.add_middleware(RateLimitMiddleware)


# Domain exception handler — every AikdapError (NotFoundError, ValidationError,
# ExternalServiceError, LLMNotConfiguredError, ...) carries its own status code
# and a stable `code` the frontend can branch on.
@app.exception_handler(AikdapError)
async def aikdap_error_handler(request: Request, exc: AikdapError):
    logger.warning(
        "api.domain_error",
        code=exc.code,
        status_code=exc.status_code,
        detail=exc.message,
        path=request.url.path,
    )
    return JSONResponse(status_code=exc.status_code, content=exc.to_dict())


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.error(
        "api.unhandled_exception",
        error=str(exc),
        path=request.url.path,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error", "code": "internal_error"},
    )


# Health Check
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
    }


# Legacy auth/projects surface (unused by the shipped research pages, kept for
# the existing login/register flow and left otherwise untouched).
app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(projects_router, prefix="/api", tags=["Projects"])

# The real research engine — matches frontend/src/services/research.ts exactly.
app.include_router(research_router, prefix="/api")
app.include_router(agents_router, prefix="/api")
app.include_router(dashboard_router, prefix="/api")
app.include_router(notifications_router, prefix="/api")
app.include_router(workspaces_router, prefix="/api")
app.include_router(settings_router, prefix="/api")
app.include_router(exports_router, prefix="/api")


@app.get("/")
async def root():
    return {
        "message": "Welcome to AIKDAP API",
        "docs": "/docs",
        "version": settings.APP_VERSION,
    }
