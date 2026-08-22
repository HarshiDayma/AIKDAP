"""Agent factory/registry.

One function builds a fresh set of agent instances per run (agents are
lightweight and stateless aside from their reporter's running counters, so a
new set per run keeps runs fully isolated). Adding an eighth agent later means
adding one line here and one node/edge in `app.langgraph.graph` — nothing
about the existing seven changes.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.agents.base import BaseAgent
from app.agents.dataset_agent.agent import DatasetRecommendationAgent
from app.agents.internet_agent.agent import InternetResearchAgent
from app.agents.orchestrator_agent import OrchestratorAgent
from app.agents.paper_agent.agent import PaperSearchAgent
from app.agents.planner_generator.agent import PlannerGeneratorAgent
from app.agents.research_analyzer.agent import ResearchAnalyzerAgent
from app.agents.synopsis_generator.agent import SynopsisGeneratorAgent
from app.agents.technology_agent.agent import TechnologyRecommendationAgent
from app.core.config import Settings, get_settings
from app.langgraph.events import AgentReporter


@dataclass
class AgentSet:
    orchestrator: BaseAgent
    paper_search: BaseAgent
    internet_research: BaseAgent
    dataset: BaseAgent
    tech_stack: BaseAgent
    research_analyzer: BaseAgent
    synopsis_generator: BaseAgent
    planner_generator: BaseAgent


def build_agent_set(settings: Settings | None = None) -> AgentSet:
    settings = settings or get_settings()

    # Analyzer -> Synopsis -> Planner all run sequentially and all report under
    # the frontend's single "synthesis" node, so they share one reporter and
    # its running token/item counters instead of each resetting to zero.
    synthesis_reporter = AgentReporter("synthesis")

    return AgentSet(
        orchestrator=OrchestratorAgent(settings),
        paper_search=PaperSearchAgent(settings),
        internet_research=InternetResearchAgent(settings),
        dataset=DatasetRecommendationAgent(settings),
        tech_stack=TechnologyRecommendationAgent(settings),
        research_analyzer=ResearchAnalyzerAgent(settings, reporter=synthesis_reporter),
        synopsis_generator=SynopsisGeneratorAgent(settings, reporter=synthesis_reporter),
        planner_generator=PlannerGeneratorAgent(settings, reporter=synthesis_reporter),
    )
