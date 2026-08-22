"""Domain exceptions.

Agents and integrations raise these instead of leaking transport errors, so the
orchestrator can decide what is retryable and the API can map failures to a
stable response shape.
"""

from typing import Any, Optional


class AikdapError(Exception):
    """Base class for every application error."""

    status_code: int = 500
    code: str = "internal_error"

    def __init__(
        self,
        message: str,
        *,
        code: Optional[str] = None,
        status_code: Optional[int] = None,
        details: Optional[dict[str, Any]] = None,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code or self.code
        self.status_code = status_code or self.status_code
        self.details = details or {}
        self.retryable = retryable

    def to_dict(self) -> dict[str, Any]:
        return {
            "detail": self.message,
            "code": self.code,
            "details": self.details,
        }


class NotFoundError(AikdapError):
    status_code = 404
    code = "not_found"


class ValidationError(AikdapError):
    status_code = 422
    code = "validation_error"


class ConflictError(AikdapError):
    status_code = 409
    code = "conflict"


class AuthError(AikdapError):
    status_code = 401
    code = "unauthorized"


class RateLimitError(AikdapError):
    status_code = 429
    code = "rate_limited"

    def __init__(self, message: str = "Rate limit exceeded", **kwargs: Any) -> None:
        kwargs.setdefault("retryable", True)
        super().__init__(message, **kwargs)


class ExternalServiceError(AikdapError):
    """An upstream data source failed. Usually worth retrying."""

    status_code = 502
    code = "external_service_error"

    def __init__(self, source: str, message: str, **kwargs: Any) -> None:
        kwargs.setdefault("retryable", True)
        details = kwargs.pop("details", {}) or {}
        details["source"] = source
        super().__init__(message, details=details, **kwargs)
        self.source = source


class LLMError(AikdapError):
    status_code = 502
    code = "llm_error"


class LLMNotConfiguredError(LLMError):
    """No credential for the selected provider — a configuration problem, not a fault."""

    status_code = 503
    code = "llm_not_configured"

    def __init__(self, provider: str) -> None:
        super().__init__(
            f"No API key configured for LLM provider '{provider}'. "
            f"Set the corresponding key in the environment to enable AI generation.",
            details={"provider": provider},
        )


class AgentExecutionError(AikdapError):
    """An agent failed after exhausting its retries."""

    status_code = 500
    code = "agent_failed"

    def __init__(self, agent: str, message: str, **kwargs: Any) -> None:
        details = kwargs.pop("details", {}) or {}
        details["agent"] = agent
        super().__init__(message, details=details, **kwargs)
        self.agent = agent


class RunCancelledError(AikdapError):
    status_code = 409
    code = "run_cancelled"
