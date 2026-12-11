/**
 * 미니 Markdown: **굵게**, *이탤릭*, ~~취소선~~, "- " 불릿, "1. " 번호 목록, "> " 인용, "## " 소제목(메모만).
 * 서식 기호는 토글로 읽어 중첩도 처리. HTML 대신 구조만 돌려줘 XSS 걱정이 없다.
 */

export type Inline = { text: string; bold?: boolean; italic?: boolean; strike?: boolean };
export type Style = { bold: boolean; italic: boolean; strike: boolean };

/** 켜진 서식만 필드로 둔 조각 */
export const inlinePart = (text: string, s: Style): Inline => ({
  text,
  ...(s.bold && { bold: true }),
  ...(s.italic && { italic: true }),
  ...(s.strike && { strike: true }),
});
export type LineKind = 'text' | 'bullet' | 'ordered' | 'quote' | 'heading';
export type Line = { kind: LineKind; parts: Inline[] };
type Block =
  | { type: 'paragraph'; lines: Inline[][] }
  | { type: 'quote'; lines: Inline[][] }
  | { type: 'heading'; parts: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] };

const BULLET = /^\s*[-*]\s+/;
const ORDERED = /^\s*\d+[.)]\s+/;
const QUOTE = /^\s*>\s?/;
const HEADING = /^\s*##(?:\s+|$)/;
const ESCAPABLE = new Set(['\\', '*', '~', '-', '.', ')', '>', '#']);

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const style: Style = { bold: false, italic: false, strike: false };
  let buf = '';
  const push = () => {
    if (!buf) return;
    out.push(inlinePart(buf, style));
    buf = '';
  };

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const next = src[i + 1];
    if (c === '\\' && next !== undefined && ESCAPABLE.has(next)) {
      buf += next;
      i++;
    } else if (c === '*') {
      push();
      if (next === '*') {
        style.bold = !style.bold;
        i++;
      } else style.italic = !style.italic;
    } else if (c === '~' && next === '~') {
      push();
      style.strike = !style.strike;
      i++;
    } else buf += c;
  }
  push();
  return out;
}

export function parseLines(src: string): Line[] {
  return src.split('\n').map((line) => {
    // 인용 안의 목록 기호는 글자로 (중첩 없음)
    if (QUOTE.test(line)) return { kind: 'quote', parts: parseInline(line.replace(QUOTE, '')) };
    if (HEADING.test(line)) return { kind: 'heading', parts: parseInline(line.replace(HEADING, '')) };
    if (BULLET.test(line)) return { kind: 'bullet', parts: parseInline(line.replace(BULLET, '')) };
    if (ORDERED.test(line)) return { kind: 'ordered', parts: parseInline(line.replace(ORDERED, '')) };
    return { kind: 'text', parts: parseInline(line) };
  });
}

/** 표시용 블록: 연속된 목록·인용 줄은 하나로, 빈 줄은 문단 구분 */
export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let breakPara = true;
  for (const { kind, parts } of parseLines(src)) {
    const prev = blocks.at(-1);
    if (kind === 'heading') {
      blocks.push({ type: 'heading', parts });
      breakPara = true;
    } else if (kind === 'quote') {
      if (prev?.type === 'quote') prev.lines.push(parts);
      else blocks.push({ type: 'quote', lines: [parts] });
      breakPara = true;
    } else if (kind !== 'text') {
      const ordered = kind === 'ordered';
      if (prev?.type === 'list' && prev.ordered === ordered) prev.items.push(parts);
      else blocks.push({ type: 'list', ordered, items: [parts] });
      breakPara = true;
    } else if (parts.length === 0) {
      breakPara = true;
    } else if (prev?.type === 'paragraph' && !breakPara) {
      prev.lines.push(parts);
    } else {
      blocks.push({ type: 'paragraph', lines: [parts] });
      breakPara = false;
    }
  }
  return blocks;
}

// ── 직렬화 (편집기 → 저장 문자열) ─────────────────────

const escapeText = (s: string) => s.replace(/[\\*~]/g, '\\$&');

function serializeInline(parts: Inline[]): string {
  let out = '';
  const cur = { bold: false, italic: false, strike: false };
  const toggleTo = (b: boolean, i: boolean, s: boolean) => {
    // parseInline 과 같은 순서(** → * → ~~)로
    if (cur.bold !== b) out += '**';
    if (cur.italic !== i) out += '*';
    if (cur.strike !== s) out += '~~';
    Object.assign(cur, { bold: b, italic: i, strike: s });
  };
  for (const p of parts) {
    if (!p.text) continue;
    toggleTo(!!p.bold, !!p.italic, !!p.strike);
    out += escapeText(p.text);
  }
  toggleTo(false, false, false);
  return out;
}

export function serializeLines(lines: Line[]): string {
  let n = 0;
  return lines
    .map(({ kind, parts }) => {
      n = kind === 'ordered' ? n + 1 : 0;
      const body = serializeInline(parts);
      if (kind === 'bullet') return `- ${body}`;
      if (kind === 'ordered') return `${n}. ${body}`;
      if (kind === 'quote') return body ? `> ${body}` : '>';
      if (kind === 'heading') return body ? `## ${body}` : '##';
      // 목록·인용·소제목 기호로 시작하는 일반 줄은 이스케이프
      if (QUOTE.test(body)) return body.replace(/^(\s*)>/, '$1\\>');
      if (HEADING.test(body)) return body.replace(/^(\s*)#/, '$1\\#');
      if (BULLET.test(body)) return body.replace(/^(\s*)-/, '$1\\-');
      if (ORDERED.test(body)) return body.replace(/^(\s*\d+)([.)])/, '$1\\$2');
      return body;
    })
    .join('\n')
    .replace(/\n+$/, '');
}

/** 서식 기호를 뺀 텍스트 (불릿은 "•", 인용 줄 앞은 quoteMark) */
export function toPlainText(src: string, quoteMark = '│ '): string {
  let n = 0;
  return parseLines(src)
    .map(({ kind, parts }) => {
      n = kind === 'ordered' ? n + 1 : 0;
      const body = parts.map((s) => s.text).join('');
      if (kind === 'bullet') return `• ${body}`;
      if (kind === 'ordered') return `${n}. ${body}`;
      if (kind === 'quote') return quoteMark + body;
      return body;
    })
    .join('\n');
}
