import { toPlainText } from './markdown';
import type { Project } from './types';

export type ExportOptions = {
  format: 'markdown' | 'text';
  withDescription: boolean;
  numbered: boolean;
};

export function exportTimeline(p: Project, timelineId: string, opts: ExportOptions): string {
  const timeline = p.timelines.find((t) => t.id === timelineId);
  if (!timeline) return '';

  const md = opts.format === 'markdown';
  const out: string[] = [md ? `# ${timeline.name} — ${p.name}` : `${timeline.name} — ${p.name}`, ''];

  let n = 0;
  for (const item of timeline.items) {
    const card = p.cards[item.cardId];
    if (!card) continue;

    if (card.kind === 'section') {
      out.push(md ? `## ${card.title}` : `[ ${card.title} ]`, '');
      continue;
    }

    n += 1;
    const title = opts.numbered ? `${n}. ${card.title}` : card.title;
    out.push(md ? `### ${title}` : title);

    const desc = card.description.trim();
    if (opts.withDescription && desc) out.push(md ? desc : indent(toPlainText(desc)));
    out.push('');
  }

  return out.join('\n').trimEnd() + '\n';
}

const indent = (s: string) =>
  s
    .split('\n')
    .map((l) => (l ? `   ${l}` : ''))
    .join('\n');
