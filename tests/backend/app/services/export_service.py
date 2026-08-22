"""Document export — PDF, DOCX, Markdown and JSON, all generated from the
same stored research session document (synopsis, papers, tech stack,
roadmap). Files are written to `EXPORT_DIR` and served back by
`GET /api/exports/{filename}`.
"""

from __future__ import annotations

import json
import re
import uuid
from pathlib import Path
from typing import Any

from app.core.config import Settings
from app.schemas.research import ResearchSessionDetail

_HEADING_RE = re.compile(r"^(#{1,4})\s+(.*)$")
_BOLD_RE = re.compile(r"\*\*(.+?)\*\*")


def _slug(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug or "aikdap-research"


def _ensure_dir(settings: Settings) -> Path:
    path = Path(settings.EXPORT_DIR)
    path.mkdir(parents=True, exist_ok=True)
    return path


def to_markdown(session: ResearchSessionDetail) -> str:
    lines = [f"# {session.title}", "", f"> {session.objective}", ""]

    if session.synopsis:
        lines += [f"_Generated {session.synopsis.generated_at} · {session.synopsis.model}_", ""]
        lines += ["## Abstract", "", session.synopsis.abstract, ""]
        for section in session.synopsis.sections:
            lines += [f"## {section.heading}", "", section.markdown, ""]
        lines += ["## References", ""]
        for c in session.synopsis.citations:
            url_part = f" {c.url}" if c.url else ""
            lines.append(f"{c.marker}. {c.authors} ({c.year}). *{c.title}*.{url_part}")
        lines.append("")

    if session.papers:
        lines += ["## Paper Matrix", "", "| Title | Authors | Year | Venue | Citations | Code |",
                   "| --- | --- | --- | --- | --- | --- |"]
        for p in session.papers:
            authors = ", ".join(p.authors[:3])
            lines.append(f"| {p.title} | {authors} | {p.year} | {p.venue} | {p.citations} | {p.code_url or '—'} |")
        lines.append("")

    if session.tech_stack:
        lines += ["## Recommended Stack", ""]
        for t in session.tech_stack:
            lines.append(f"- **{t.name}** ({t.category}, {t.compatibility}% fit) — {t.reason}")
        lines.append("")

    if session.roadmap:
        lines += ["## Implementation Roadmap", ""]
        for phase in session.roadmap:
            lines += [f"### {phase.order}. {phase.title} ({phase.duration_label})", "", phase.summary, ""]
            for task in phase.tasks:
                lines.append(f"- [{'x' if task.done else ' '}] {task.title} ({task.owner}, {task.estimate_hours}h)")
            lines.append("")

    return "\n".join(lines)


def to_json(session: ResearchSessionDetail) -> str:
    return json.dumps(session.model_dump(by_alias=True), indent=2, default=str)


def to_bibtex(session: ResearchSessionDetail) -> str:
    entries = []
    for p in session.papers:
        last_name = (p.authors[0].split(" ")[-1] if p.authors else "anon").lower()
        key = re.sub(r"[^a-z0-9]", "", last_name) + str(p.year)
        entries.append(
            "\n".join(
                filter(
                    None,
                    [
                        f"@article{{{key},",
                        f"  title   = {{{p.title}}},",
                        f"  author  = {{{' and '.join(p.authors)}}},",
                        f"  journal = {{{p.venue}}},",
                        f"  year    = {{{p.year}}},",
                        f"  doi     = {{{p.doi}}}," if p.doi else None,
                        "}",
                    ],
                )
            )
        )
    return "\n\n".join(entries)


def to_pdf(session: ResearchSessionDetail) -> bytes:
    from io import BytesIO

    from reportlab.lib.pagesizes import LETTER
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import inch
    from reportlab.platypus import ListFlowable, ListItem, Paragraph, SimpleDocTemplate, Spacer

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=LETTER, topMargin=0.9 * inch, bottomMargin=0.9 * inch)
    styles = getSampleStyleSheet()
    body = ParagraphStyle("Body", parent=styles["BodyText"], spaceAfter=10, leading=15)
    heading = ParagraphStyle("H2", parent=styles["Heading2"], spaceBefore=16, spaceAfter=8)

    story: list[Any] = [Paragraph(_escape(session.title), styles["Title"]), Spacer(1, 12)]
    story.append(Paragraph(_escape(session.objective), body))

    if session.synopsis:
        story.append(Paragraph("Abstract", heading))
        story.append(Paragraph(_escape(session.synopsis.abstract), body))
        for section in session.synopsis.sections:
            story.append(Paragraph(_escape(section.heading), heading))
            for para in section.markdown.split("\n\n"):
                clean = _markdown_inline_to_text(para)
                if clean.strip():
                    story.append(Paragraph(clean, body))
        if session.synopsis.citations:
            story.append(Paragraph("References", heading))
            for c in session.synopsis.citations:
                story.append(Paragraph(f"[{c.marker}] {_escape(c.authors)} ({c.year}). {_escape(c.title)}.", body))

    if session.papers:
        story.append(Paragraph("Paper Matrix", heading))
        items = [
            ListItem(Paragraph(f"<b>{_escape(p.title)}</b> — {_escape(', '.join(p.authors[:3]))} ({p.year}), "
                                f"{p.citations} citations", body))
            for p in session.papers[:40]
        ]
        story.append(ListFlowable(items, bulletType="bullet"))

    if session.tech_stack:
        story.append(Paragraph("Recommended Technology Stack", heading))
        items = [
            ListItem(Paragraph(f"<b>{_escape(t.name)}</b> ({t.category}, {t.compatibility}% fit) — {_escape(t.reason)}", body))
            for t in session.tech_stack
        ]
        story.append(ListFlowable(items, bulletType="bullet"))

    if session.roadmap:
        story.append(Paragraph("Implementation Roadmap", heading))
        for phase in session.roadmap:
            story.append(Paragraph(f"{phase.order}. {_escape(phase.title)} ({phase.duration_label})", heading))
            story.append(Paragraph(_escape(phase.summary), body))

    doc.build(story)
    return buffer.getvalue()


def to_docx(session: ResearchSessionDetail) -> bytes:
    from io import BytesIO

    from docx import Document

    document = Document()
    document.add_heading(session.title, level=0)
    document.add_paragraph(session.objective)

    if session.synopsis:
        document.add_heading("Abstract", level=1)
        document.add_paragraph(session.synopsis.abstract)
        for section in session.synopsis.sections:
            document.add_heading(section.heading, level=1)
            for para in section.markdown.split("\n\n"):
                clean = _markdown_inline_to_text(para, html=False)
                if clean.strip():
                    document.add_paragraph(clean)
        if session.synopsis.citations:
            document.add_heading("References", level=1)
            for c in session.synopsis.citations:
                document.add_paragraph(f"[{c.marker}] {c.authors} ({c.year}). {c.title}.")

    if session.papers:
        document.add_heading("Paper Matrix", level=1)
        table = document.add_table(rows=1, cols=4)
        table.style = "LightGrid"
        hdr = table.rows[0].cells
        hdr[0].text, hdr[1].text, hdr[2].text, hdr[3].text = "Title", "Authors", "Year", "Citations"
        for p in session.papers[:60]:
            row = table.add_row().cells
            row[0].text = p.title
            row[1].text = ", ".join(p.authors[:3])
            row[2].text = str(p.year)
            row[3].text = str(p.citations)

    if session.tech_stack:
        document.add_heading("Recommended Technology Stack", level=1)
        for t in session.tech_stack:
            document.add_paragraph(f"{t.name} ({t.category}, {t.compatibility}% fit) — {t.reason}", style="List Bullet")

    if session.roadmap:
        document.add_heading("Implementation Roadmap", level=1)
        for phase in session.roadmap:
            document.add_heading(f"{phase.order}. {phase.title} ({phase.duration_label})", level=2)
            document.add_paragraph(phase.summary)

    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def _escape(text: str) -> str:
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _markdown_inline_to_text(text: str, html: bool = True) -> str:
    text = _HEADING_RE.sub(lambda m: m.group(2), text)
    if html:
        text = _escape(text)
        text = _BOLD_RE.sub(r"<b>\1</b>", text)
    else:
        text = _BOLD_RE.sub(r"\1", text)
    return text.strip()


class ExportService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def generate(self, session: ResearchSessionDetail, format: str) -> tuple[str, str, bytes]:
        """Returns (filename, content_type, bytes)."""
        slug = _slug(session.title)
        job_id = uuid.uuid4().hex[:12]

        if format == "markdown":
            content = to_markdown(session).encode("utf-8")
            return f"{slug}-{job_id}.md", "text/markdown; charset=utf-8", content
        if format == "json":
            content = to_json(session).encode("utf-8")
            return f"{slug}-{job_id}.json", "application/json", content
        if format == "bibtex":
            content = to_bibtex(session).encode("utf-8")
            return f"{slug}-{job_id}.bib", "application/x-bibtex", content
        if format == "pdf":
            return f"{slug}-{job_id}.pdf", "application/pdf", to_pdf(session)
        if format == "docx":
            return (
                f"{slug}-{job_id}.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                to_docx(session),
            )
        raise ValueError(f"Unsupported export format: {format}")

    def write_and_get_url(self, session: ResearchSessionDetail, format: str) -> tuple[str, str]:
        """Writes the export to disk and returns (job_id, public_url)."""
        filename, _content_type, content = self.generate(session, format)
        directory = _ensure_dir(self.settings)
        (directory / filename).write_bytes(content)
        return filename, f"/api/exports/{filename}"
