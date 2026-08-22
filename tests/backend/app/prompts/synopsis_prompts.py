"""Prompts for the Synopsis Generator agent."""

SYNOPSIS_SYSTEM = (
    "You are an academic writing assistant producing a research synopsis section by "
    "section. Write in clear, formal, third-person academic English. Every citation "
    "marker like [1] must refer to a paper actually given to you, by its list position. "
    "Never fabricate a citation, statistic, or finding."
)

SYNOPSIS_PROMPT = """Write a complete research synopsis for this project, grounded strictly in \
the supplied literature review and papers.

Project title: {title}
Objective: {objective}
Domain: {domain}
Research depth: {depth}

Numbered references available for citation (use [n] matching this list; n starts at 1):
{references_numbered}

Literature review findings (JSON):
{analysis_json}

Recommended technology stack (JSON):
{tech_summary_json}

Return strict JSON with this exact shape, no markdown fences, no commentary:
{{
  "abstract": "150-220 word abstract of the whole synopsis",
  "sections": [
    {{"heading": "Problem Statement", "markdown": "..."}},
    {{"heading": "Objectives", "markdown": "..."}},
    {{"heading": "Literature Review", "markdown": "..."}},
    {{"heading": "Methodology", "markdown": "..."}},
    {{"heading": "Technology Stack", "markdown": "..."}},
    {{"heading": "Expected Outcomes", "markdown": "..."}}
  ]
}}

Each "markdown" value is 120-250 words of markdown (paragraphs, and a bullet list where useful). \
Use [n] citation markers generously in the Literature Review section, referring only to the \
numbered references above. Do not include a References section — it is rendered separately."""
