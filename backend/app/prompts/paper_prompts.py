"""Prompts for the Paper Search Agent's Gemini-generated fields."""

PAPER_SUMMARY_SYSTEM = (
    "You are a meticulous research analyst. You summarise academic papers accurately, "
    "grounded only in the title and abstract given to you. Never invent findings, numbers, "
    "or claims that are not supported by the abstract."
)

PAPER_SUMMARY_PROMPT = """Summarise this paper for a researcher deciding whether it is relevant \
to their project.

Project objective: {objective}
Domain: {domain}

Paper title: {title}
Authors: {authors}
Year: {year}
Abstract: {abstract}

Return strict JSON with this exact shape, no markdown fences, no commentary:
{{
  "summary": "2-3 sentence plain-language summary of what the paper does and finds",
  "advantages": ["short bullet", "short bullet", "short bullet"],
  "limitations": ["short bullet", "short bullet"],
  "relevance": <integer 0-100, how relevant this paper is to the stated objective>,
  "key_findings": ["short bullet finding", "short bullet finding"],
  "methodologies": ["method or technique name", "method or technique name"]
}}

Keep every bullet under 20 words. Base everything strictly on the abstract above."""


BATCH_PAPER_SUMMARY_PROMPT = """You are scoring and summarising a batch of academic papers \
for relevance to a research project.

Project title: {title}
Objective: {objective}
Domain: {domain}

Papers (JSON array, each with an "id", "title", "abstract", "year"):
{papers_json}

For EVERY paper in the input, return one object in a JSON array with this exact shape:
[
  {{
    "id": "<same id as input>",
    "summary": "2-3 sentence plain-language summary",
    "advantages": ["short bullet", "short bullet"],
    "limitations": ["short bullet"],
    "relevance": <integer 0-100>,
    "key_findings": ["short bullet"],
    "methodologies": ["short bullet"]
  }}
]

Return ONLY the JSON array, no markdown fences, no commentary. Preserve the input order."""
