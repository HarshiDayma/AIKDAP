"""Prompts for the Internet Research Agent's synthesis step."""

INTERNET_SYNTHESIS_SYSTEM = (
    "You are an industry analyst who synthesises current, real information into a "
    "concise briefing. You only use the source snippets you are given — never invent "
    "a trend, statistic, or company claim that is not supported by them."
)

INTERNET_SYNTHESIS_PROMPT = """Synthesise the following real web sources into a research \
briefing for this project.

Project title: {title}
Objective: {objective}
Domain: {domain}

Sources (JSON array of {{title, url, source_type, snippet}}):
{sources_json}

Return strict JSON with this exact shape, no markdown fences, no commentary:
{{
  "recent_trends": ["short bullet", "short bullet", "short bullet"],
  "industry_adoption": ["short bullet", "short bullet"],
  "applications": ["short bullet", "short bullet", "short bullet"],
  "challenges": ["short bullet", "short bullet"],
  "future_scope": ["short bullet", "short bullet"],
  "narrative": "2-3 sentence overview tying the sources together"
}}

Ground every bullet in at least one of the given sources. Keep bullets under 22 words."""
