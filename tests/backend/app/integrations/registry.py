"""Integration factory.

One place that knows how to construct every source client. Agents ask the
registry for "the paper sources" or "the dataset sources" and get back live
instances wired to the shared HTTP client and cache — adding a new source is
one entry here, not a change to any agent.
"""

from __future__ import annotations

from functools import lru_cache

from app.core.cache import CacheService, cache_service
from app.core.config import Settings, get_settings
from app.core.http import HttpClient, http_client
from app.integrations.arxiv_client import ArxivClient
from app.integrations.core_client import CoreClient
from app.integrations.crossref_client import CrossrefClient
from app.integrations.devto_client import DevToClient
from app.integrations.github_client import GithubClient
from app.integrations.hackernews_client import HackerNewsClient
from app.integrations.huggingface_client import HuggingFaceClient
from app.integrations.kaggle_client import KaggleClient
from app.integrations.openalex_client import OpenAlexClient
from app.integrations.paperswithcode_client import PapersWithCodeClient
from app.integrations.semantic_scholar_client import SemanticScholarClient
from app.integrations.stackexchange_client import StackExchangeClient
from app.integrations.uci_client import UciClient


class IntegrationRegistry:
    """Lazily-built, cached instances of every source client."""

    def __init__(self, settings: Settings, http: HttpClient, cache: CacheService) -> None:
        self._settings = settings
        self._http = http
        self._cache = cache

        self.arxiv = ArxivClient(settings, http=http, cache=cache)
        self.semantic_scholar = SemanticScholarClient(settings, http=http, cache=cache)
        self.crossref = CrossrefClient(settings, http=http, cache=cache)
        self.core = CoreClient(settings, http=http, cache=cache)
        self.openalex = OpenAlexClient(settings, http=http, cache=cache)

        self.huggingface = HuggingFaceClient(settings, http=http, cache=cache)
        self.kaggle = KaggleClient(settings, http=http, cache=cache)
        self.uci = UciClient(settings, http=http, cache=cache)
        self.paperswithcode = PapersWithCodeClient(settings, http=http, cache=cache)

        self.github = GithubClient(settings, http=http, cache=cache)
        self.hackernews = HackerNewsClient(settings, http=http, cache=cache)
        self.stackexchange = StackExchangeClient(settings, http=http, cache=cache)
        self.devto = DevToClient(settings, http=http, cache=cache)

    @property
    def paper_sources(self) -> list:
        return [self.arxiv, self.semantic_scholar, self.openalex, self.crossref, self.core]

    @property
    def dataset_sources(self) -> list:
        return [self.huggingface, self.kaggle, self.paperswithcode, self.uci]

    @property
    def web_sources(self) -> list:
        return [self.github, self.hackernews, self.stackexchange, self.devto]


@lru_cache
def get_integration_registry() -> IntegrationRegistry:
    return IntegrationRegistry(get_settings(), http_client, cache_service)
