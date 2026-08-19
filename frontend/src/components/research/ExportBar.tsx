import { Download, FileCode2, FileJson, FileText, FileType2, Quote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dropdown, DropdownItem, DropdownLabel, DropdownSeparator } from '@/components/ui/dropdown';
import { useExportSession } from '@/hooks/useResearch';
import { useToast } from '@/context/toast';
import { USE_MOCK_API } from '@/services/api';
import { downloadBlob, slugify } from '@/lib/utils';
import type { ExportFormat, ResearchSessionDetail } from '@/types';

function toMarkdown(session: ResearchSessionDetail): string {
  const lines: string[] = [`# ${session.title}`, '', `> ${session.objective}`, ''];

  if (session.synopsis) {
    lines.push(`_Generated ${new Date(session.synopsis.generatedAt).toLocaleString()} · ${session.synopsis.model}_`, '');
    lines.push('## Abstract', '', session.synopsis.abstract, '');
    for (const section of session.synopsis.sections) {
      lines.push(`## ${section.heading}`, '', section.markdown, '');
    }
    lines.push('## References', '');
    session.synopsis.citations.forEach((citation) => {
      lines.push(
        `${citation.marker}. ${citation.authors} (${citation.year}). *${citation.title}*.${
          citation.url ? ` ${citation.url}` : ''
        }`,
      );
    });
    lines.push('');
  }

  if (session.papers.length) {
    lines.push('## Paper matrix', '');
    lines.push('| Title | Authors | Year | Venue | Citations | Code |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    session.papers.forEach((paper) => {
      lines.push(
        `| ${paper.title} | ${paper.authors.slice(0, 3).join(', ')} | ${paper.year} | ${paper.venue} | ${paper.citations} | ${paper.codeUrl ?? '—'} |`,
      );
    });
    lines.push('');
  }

  if (session.techStack.length) {
    lines.push('## Recommended stack', '');
    session.techStack.forEach((tech) => {
      lines.push(`- **${tech.name}** (${tech.category}, ${tech.compatibility}% fit) — ${tech.reason}`);
    });
    lines.push('');
  }

  if (session.roadmap.length) {
    lines.push('## Implementation roadmap', '');
    session.roadmap.forEach((phase) => {
      lines.push(`### ${phase.order}. ${phase.title} (${phase.durationLabel})`, '', phase.summary, '');
      phase.tasks.forEach((task) => lines.push(`- [${task.done ? 'x' : ' '}] ${task.title}`));
      lines.push('');
    });
  }

  return lines.join('\n');
}

function toBibtex(session: ResearchSessionDetail): string {
  return session.papers
    .map((paper) => {
      const key = `${paper.authors[0]?.split(' ').pop()?.toLowerCase() ?? 'anon'}${paper.year}`;
      return [
        `@article{${key},`,
        `  title   = {${paper.title}},`,
        `  author  = {${paper.authors.join(' and ')}},`,
        `  journal = {${paper.venue}},`,
        `  year    = {${paper.year}},`,
        paper.doi ? `  doi     = {${paper.doi}},` : '',
        `}`,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');
}

/** Export menu. Text formats are rendered in the browser; PDF/DOCX are backend jobs. */
export function ExportBar({ session }: { session: ResearchSessionDetail }) {
  const exportSession = useExportSession();
  const { toast } = useToast();
  const base = slugify(session.title) || 'aikdap-research';

  const run = async (format: ExportFormat) => {
    if (format === 'markdown') {
      downloadBlob(toMarkdown(session), `${base}.md`, 'text/markdown;charset=utf-8');
      toast({ title: 'Markdown exported', variant: 'success' });
      return;
    }
    if (format === 'json') {
      downloadBlob(JSON.stringify(session, null, 2), `${base}.json`, 'application/json');
      toast({ title: 'JSON exported', variant: 'success' });
      return;
    }
    if (format === 'bibtex') {
      downloadBlob(toBibtex(session), `${base}.bib`, 'application/x-bibtex');
      toast({ title: 'BibTeX exported', description: `${session.papers.length} entries`, variant: 'success' });
      return;
    }

    const job = await exportSession.mutateAsync({ sessionId: session.id, format });
    toast({
      title: `${format.toUpperCase()} export queued`,
      description: USE_MOCK_API
        ? 'Rendering runs on the backend — connect the API to download the file.'
        : `Job ${job.id} is ${job.status}.`,
      variant: USE_MOCK_API ? 'info' : 'success',
    });
  };

  return (
    <Dropdown
      trigger={({ toggle }) => (
        <Button variant="secondary" onClick={toggle} loading={exportSession.isPending}>
          <Download className="h-4 w-4" aria-hidden />
          Export
        </Button>
      )}
    >
      {(close) => (
        <>
          <DropdownLabel>Document</DropdownLabel>
          <DropdownItem
            icon={<FileType2 className="h-4 w-4" />}
            onClick={() => {
              close();
              void run('pdf');
            }}
          >
            PDF report
          </DropdownItem>
          <DropdownItem
            icon={<FileText className="h-4 w-4" />}
            onClick={() => {
              close();
              void run('docx');
            }}
          >
            Word (DOCX)
          </DropdownItem>
          <DropdownItem
            icon={<FileCode2 className="h-4 w-4" />}
            onClick={() => {
              close();
              void run('markdown');
            }}
          >
            Markdown
          </DropdownItem>
          <DropdownSeparator />
          <DropdownLabel>Data</DropdownLabel>
          <DropdownItem
            icon={<Quote className="h-4 w-4" />}
            onClick={() => {
              close();
              void run('bibtex');
            }}
          >
            BibTeX citations
          </DropdownItem>
          <DropdownItem
            icon={<FileJson className="h-4 w-4" />}
            onClick={() => {
              close();
              void run('json');
            }}
          >
            Raw JSON
          </DropdownItem>
        </>
      )}
    </Dropdown>
  );
}
