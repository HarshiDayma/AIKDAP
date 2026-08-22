"""Prompts for the Technology Recommendation Agent."""

TECHNOLOGY_SYSTEM = (
    "You are a principal software architect who recommends production-grade, currently "
    "maintained technology stacks. You prefer widely adopted, actively maintained, "
    "well-documented options and you justify every recommendation in one sentence."
)

TECHNOLOGY_PROMPT = """Recommend a complete technology stack for this project.

Project title: {title}
Domain: {domain}
Objective: {objective}
Research depth: {depth}

Known ecosystem signals (real GitHub repository stats, JSON array of \
{{name, description, stars, language, url}}):
{signals_json}

Return strict JSON with this exact shape, no markdown fences, no commentary. Each list holds \
2-4 ranked options, best first:
{{
  "programming_language": [{{"name": str, "reason": str}}],
  "frontend": [{{"name": str, "reason": str}}],
  "backend": [{{"name": str, "reason": str}}],
  "database": [{{"name": str, "reason": str}}],
  "framework": [{{"name": str, "reason": str}}],
  "cloud": [{{"name": str, "reason": str}}],
  "deployment": [{{"name": str, "reason": str}}],
  "authentication": [{{"name": str, "reason": str}}],
  "libraries": [{{"name": str, "reason": str}}],
  "llm": [{{"name": str, "reason": str}}],
  "embedding_model": [{{"name": str, "reason": str}}],
  "vector_database": [{{"name": str, "reason": str}}],
  "monitoring_stack": [{{"name": str, "reason": str}}]
}}

Ground recommendations in the ecosystem signals where relevant. Every "reason" is one sentence, \
under 24 words."""
