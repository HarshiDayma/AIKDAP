"""Generic retry decorator for non-HTTP operations (LLM calls, DB writes).

Built on tenacity so retry policy is declarative and testable. HTTP-specific
retry lives in `app.core.http` because it needs `Retry-After` and per-source
pacing; this is for everything else.
"""

from __future__ import annotations

from typing import Callable, TypeVar

from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential_jitter,
)

from app.core.logging import get_logger

logger = get_logger(__name__)

T = TypeVar("T")


def retryable(
    *,
    exceptions: tuple[type[Exception], ...],
    attempts: int = 3,
    min_wait: float = 1.0,
    max_wait: float = 10.0,
    operation: str = "operation",
):
    """Decorator factory: retries an async callable on the given exception types."""

    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        async def wrapper(*args: object, **kwargs: object) -> T:
            attempt_no = 0
            async for attempt in AsyncRetrying(
                stop=stop_after_attempt(attempts),
                wait=wait_exponential_jitter(initial=min_wait, max=max_wait),
                retry=retry_if_exception_type(exceptions),
                reraise=True,
            ):
                with attempt:
                    attempt_no += 1
                    if attempt_no > 1:
                        logger.info("retry.attempt", operation=operation, attempt=attempt_no)
                    return await func(*args, **kwargs)
            raise RuntimeError("unreachable")  # pragma: no cover

        wrapper.__name__ = getattr(func, "__name__", "wrapped")
        wrapper.__doc__ = func.__doc__
        return wrapper

    return decorator
