"""Application configuration.

Everything is environment driven — no credential, endpoint or tuning constant is
hardcoded in business logic. Settings are grouped so an operator can reason about
one subsystem at a time.
"""

from functools import lru_cache
from typing import Literal, Optional

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ------------------------------------------------------------------ App
    APP_NAME: str = "AIKDAP"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    ENVIRONMENT: str = "development"

    # --------------------------------------------------------------- Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # ------------------------------------------------------------- Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/aikdap"
    DATABASE_POOL_SIZE: int = 20
    DATABASE_MAX_OVERFLOW: int = 10
    DATABASE_POOL_TIMEOUT: int = 30
    DATABASE_POOL_RECYCLE: int = 3600

    # ---------------------------------------------------------------- Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_CACHE_URL: str = "redis://localhost:6379/1"
    CACHE_ENABLED: bool = True
    CACHE_TTL_SECONDS: int = 60 * 60 * 12
    CACHE_NAMESPACE: str = "aikdap"

    # ------------------------------------------------------------------ JWT
    JWT_SECRET_KEY: str = "your-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # When false the research API accepts anonymous callers and attributes work
    # to a single workspace owner. Turn it on for multi-tenant deployments.
    REQUIRE_AUTH: bool = False
    ANONYMOUS_OWNER_NAME: str = "AIKDAP Researcher"
    ANONYMOUS_OWNER_EMAIL: str = "researcher@aikdap.local"

    # Dashboard "credits" is a real token-usage budget (no billing system in
    # scope) — `used` sums actual tokens consumed this calendar month.
    MONTHLY_TOKEN_BUDGET: int = 2_000_000

    # --------------------------------------------------------- OAuth Google
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GOOGLE_REDIRECT_URI: Optional[str] = "http://localhost:3000/auth/google/callback"

    # ----------------------------------------------------------------- CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]
    CORS_ALLOW_CREDENTIALS: bool = True
    CORS_ALLOW_METHODS: list[str] = ["*"]
    CORS_ALLOW_HEADERS: list[str] = ["*"]

    # ------------------------------------------------------------------ LLM
    # Default provider for every agent. Swap without touching business logic.
    LLM_PROVIDER: Literal["gemini", "openai", "anthropic"] = "gemini"
    LLM_TEMPERATURE: float = 0.3
    LLM_MAX_OUTPUT_TOKENS: int = 8192
    LLM_TIMEOUT_SECONDS: int = 120
    LLM_MAX_RETRIES: int = 3
    LLM_MAX_CONCURRENCY: int = 4

    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.0-flash"
    GEMINI_FALLBACK_MODEL: str = "gemini-2.0-flash-lite"

    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"

    ANTHROPIC_API_KEY: Optional[str] = None
    ANTHROPIC_MODEL: str = "claude-sonnet-4-20250514"
    ANTHROPIC_BASE_URL: str = "https://api.anthropic.com/v1"

    # -------------------------------------------------- Research API access
    # Every scholarly source below is free. Keys are optional and only raise
    # rate limits or unlock extra sources.
    RESEARCH_CONTACT_EMAIL: str = "research@aikdap.local"  # OpenAlex/Crossref polite pool
    SEMANTIC_SCHOLAR_API_KEY: Optional[str] = None
    CORE_API_KEY: Optional[str] = None
    KAGGLE_USERNAME: Optional[str] = None
    KAGGLE_KEY: Optional[str] = None
    GITHUB_TOKEN: Optional[str] = None
    HUGGINGFACE_TOKEN: Optional[str] = None

    ARXIV_API_URL: str = "https://export.arxiv.org/api/query"
    SEMANTIC_SCHOLAR_API_URL: str = "https://api.semanticscholar.org/graph/v1"
    CROSSREF_API_URL: str = "https://api.crossref.org"
    CORE_API_URL: str = "https://api.core.ac.uk/v3"
    OPENALEX_API_URL: str = "https://api.openalex.org"
    HUGGINGFACE_API_URL: str = "https://huggingface.co/api"
    KAGGLE_API_URL: str = "https://www.kaggle.com/api/v1"
    UCI_API_URL: str = "https://archive.ics.uci.edu/api"
    PAPERSWITHCODE_API_URL: str = "https://paperswithcode.com/api/v1"
    GITHUB_API_URL: str = "https://api.github.com"
    HACKERNEWS_API_URL: str = "https://hn.algolia.com/api/v1"
    STACKEXCHANGE_API_URL: str = "https://api.stackexchange.com/2.3"
    DEVTO_API_URL: str = "https://dev.to/api"

    # ------------------------------------------------------------ Agent run
    HTTP_TIMEOUT_SECONDS: float = 25.0
    HTTP_CONNECT_TIMEOUT_SECONDS: float = 8.0
    HTTP_MAX_RETRIES: int = 3
    HTTP_MAX_CONNECTIONS: int = 64
    HTTP_USER_AGENT: str = "AIKDAP/1.0 (+https://github.com/aikdap; research-assistant)"

    AGENT_TIMEOUT_SECONDS: int = 240
    AGENT_MAX_RETRIES: int = 2
    RUN_TIMEOUT_SECONDS: int = 1800
    MAX_CONCURRENT_RUNS: int = 4

    # Paper volume per research depth (quick / standard / deep_dive).
    DEPTH_PAPER_LIMITS: dict[str, int] = {"quick": 12, "standard": 30, "deep_dive": 60}
    DEPTH_SUBQUERY_LIMITS: dict[str, int] = {"quick": 2, "standard": 4, "deep_dive": 6}
    DEPTH_SUMMARY_LIMITS: dict[str, int] = {"quick": 6, "standard": 15, "deep_dive": 30}
    MAX_PAPERS_HARD_LIMIT: int = 100

    # Per-source pacing (requests per second) — respects each provider's policy.
    SOURCE_RATE_LIMITS: dict[str, float] = {
        "arxiv": 0.34,
        "semantic_scholar": 1.0,
        "crossref": 5.0,
        "core": 2.0,
        "openalex": 8.0,
        "huggingface": 5.0,
        "kaggle": 2.0,
        "uci": 2.0,
        "paperswithcode": 2.0,
        "github": 3.0,
        "hackernews": 5.0,
        "stackexchange": 2.0,
        "devto": 3.0,
    }

    # --------------------------------------------------------------- Vector
    VECTOR_DB_TYPE: str = "faiss"
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: Optional[str] = None

    # -------------------------------------------------------------- Storage
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin"
    MINIO_SECURE: bool = False
    MINIO_BUCKET: str = "aikdap"

    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_REGION: str = "us-east-1"
    AWS_BUCKET: Optional[str] = None

    EXPORT_DIR: str = "uploads/exports"

    # --------------------------------------------------------------- Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/2"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/3"

    # -------------------------------------------------------------- Logging
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "json"

    # --------------------------------------------------------- Rate limiting
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_PER_MINUTE: int = 120
    RATE_LIMIT_BURST: int = 30

    # ---------------------------------------------------------- File upload
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024
    ALLOWED_FILE_TYPES: list[str] = [
        "application/pdf",
        "text/plain",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"

    # ------------------------------------------------------------- Helpers
    @property
    def llm_configured(self) -> bool:
        """True when the selected provider has a usable credential."""
        return bool(
            {
                "gemini": self.GEMINI_API_KEY,
                "openai": self.OPENAI_API_KEY,
                "anthropic": self.ANTHROPIC_API_KEY,
            }.get(self.LLM_PROVIDER)
        )

    def paper_limit_for(self, depth: str, requested: Optional[int] = None) -> int:
        """Requested cap wins, bounded by the depth default and the hard limit."""
        default = self.DEPTH_PAPER_LIMITS.get(depth, self.DEPTH_PAPER_LIMITS["standard"])
        limit = requested or default
        return max(3, min(limit, self.MAX_PAPERS_HARD_LIMIT))

    def subquery_limit_for(self, depth: str) -> int:
        return self.DEPTH_SUBQUERY_LIMITS.get(depth, self.DEPTH_SUBQUERY_LIMITS["standard"])

    def summary_limit_for(self, depth: str) -> int:
        return self.DEPTH_SUMMARY_LIMITS.get(depth, self.DEPTH_SUMMARY_LIMITS["standard"])


@lru_cache
def get_settings() -> Settings:
    """Cached accessor — use this in dependency injection."""
    return Settings()


settings = get_settings()
