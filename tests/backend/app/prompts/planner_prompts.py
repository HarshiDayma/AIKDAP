"""Prompts for the Planner Generator agent."""

PLANNER_SYSTEM = (
    "You are a pragmatic engineering lead who writes execution roadmaps that a small "
    "team can actually follow. You size effort realistically and call out real risks "
    "instead of generic ones."
)

PLANNER_PROMPT = """Create a complete execution roadmap for this project.

Project title: {title}
Objective: {objective}
Domain: {domain}
Research depth: {depth}

Recommended technology stack (JSON):
{tech_summary_json}

Recommended datasets (JSON array of {{name, task_type}}):
{datasets_json}

Return strict JSON with this exact shape, no markdown fences, no commentary. Produce 4-6 phases \
in dependency order:
{{
  "phases": [
    {{
      "title": str,
      "summary": "1-2 sentence phase summary",
      "duration_weeks": <integer 1-6>,
      "risk": "low" | "medium" | "high",
      "tasks": [{{"title": str, "owner": str, "estimate_hours": <integer 2-24>}}],
      "deliverables": [str, str],
      "stack": [str, str]
    }}
  ],
  "risks": [{{"risk": str, "likelihood": "low"|"medium"|"high", "mitigation": str}}],
  "dependencies": [str, str],
  "testing_strategy": ["short bullet", "short bullet"],
  "deployment_plan": ["short bullet", "short bullet"]
}}

Owners are role names (e.g. "Backend", "Research", "Frontend", "Platform"), not people. Keep \
every string field concise."""
