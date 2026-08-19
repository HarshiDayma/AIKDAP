"""The research graph.

    START -> orchestrator -> (paper_search | internet_research | dataset | tech_stack)
          -> join -> research_analyzer -> synopsis_generator -> planner_generator -> END

The four middle agents run in the same superstep (true parallelism, not a
sequential loop with an `asyncio.gather` bolted on) because LangGraph fans out
to every node an edge points at from a shared source. `join` is a no-op node
that simply waits for all four incoming edges — LangGraph does not advance a
node until every one of its predecessors has completed, so it is the fan-in
point. Adding an eighth agent later means adding one `add_node` + rewiring the
edges around it; nothing about the seven existing nodes changes.
"""

from __future__ import annotations

from typing import Any

from langgraph.graph import END, START, StateGraph

from app.agents.registry import AgentSet, build_agent_set
from app.langgraph.state import ResearchRunState


async def _join(state: ResearchRunState) -> dict[str, Any]:
    return {}


def build_research_graph(agents: AgentSet | None = None):
    agents = agents or build_agent_set()

    graph = StateGraph(ResearchRunState)

    graph.add_node("orchestrator", agents.orchestrator)
    graph.add_node("paper_search", agents.paper_search)
    graph.add_node("internet_research", agents.internet_research)
    graph.add_node("dataset", agents.dataset)
    graph.add_node("tech_stack", agents.tech_stack)
    graph.add_node("join", _join)
    graph.add_node("research_analyzer", agents.research_analyzer)
    graph.add_node("synopsis_generator", agents.synopsis_generator)
    graph.add_node("planner_generator", agents.planner_generator)

    graph.add_edge(START, "orchestrator")

    # Fan-out: all four run concurrently once the orchestrator finishes.
    for node in ("paper_search", "internet_research", "dataset", "tech_stack"):
        graph.add_edge("orchestrator", node)
        graph.add_edge(node, "join")

    # Sequential synthesis pipeline.
    graph.add_edge("join", "research_analyzer")
    graph.add_edge("research_analyzer", "synopsis_generator")
    graph.add_edge("synopsis_generator", "planner_generator")
    graph.add_edge("planner_generator", END)

    return graph.compile()
