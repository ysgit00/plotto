/**
 * 미니 Markdown: **굵게**, *이탤릭*, ~~취소선~~, "- " 불릿, "1. " 번호 목록, "> " 인용, "## " 소제목(메모만).
 * 목록은 줄 앞 공백으로 MAX_DEPTH 단계까지 들여 쓴다.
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
/** depth: 목록의 들여쓰기 단계 (0 이면 생략) */
export type Line = { kind: LineKind; parts: Inline[]; depth?: number };
export type ListBlock = { type: 'list'; ordered: boolean; items: ListItem[] };
type ListItem = { parts: Inline[]; children: ListBlock[] };
type Block =
  | { type: 'paragraph'; lines: Inline[][] }
  | { type: 'quote'; lines: Inline[][] }
  | { type: 'heading'; parts: Inline[] }
  | ListBlock;

/** 목록 단계 수 */
export const MAX_DEPTH = 3;
/** 한 단계 들여쓰기. 4칸이어야 다른 Markdown 앱에서도 번호 목록의 하위로 읽힌다 */
const INDENT = '    ';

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
  // 이어지는 목록에서 지금 줄을 품은 단계들의 들여쓰기 폭
  let widths: number[] = [];
  const list = (kind: 'bullet' | 'ordered', line: string, marker: RegExp): Line => {
    const width = line.match(/^\s*/)![0].replace(/\t/g, INDENT).length;
    // 2칸은 더 들어가야 하위 단계
    while (widths.length && width < widths.at(-1)! + 2) widths.pop();
    widths.push(width);
    const depth = Math.min(widths.length, MAX_DEPTH) - 1;
    return { kind, parts: parseInline(line.replace(marker, '')), ...(depth && { depth }) };
  };

  return src.split('\n').map((line) => {
    const isList = !QUOTE.test(line) && !HEADING.test(line);
    if (isList && BULLET.test(line)) return list('bullet', line, BULLET);
    if (isList && ORDERED.test(line)) return list('ordered', line, ORDERED);
    widths = [];
    // 인용 안의 목록 기호는 글자로 (중첩 없음)
    if (QUOTE.test(line)) return { kind: 'quote', parts: parseInline(line.replace(QUOTE, '')) };
    if (HEADING.test(line)) return { kind: 'heading', parts: parseInline(line.replace(HEADING, '')) };
    return { kind: 'text', parts: parseInline(line) };
  });
}

/** 표시용 블록: 연속된 목록·인용 줄은 하나로, 빈 줄은 문단 구분 */
export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let breakPara = true;
  for (const { kind, parts, depth = 0 } of parseLines(src)) {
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
      // depth 만큼 마지막 항목 안으로 내려간다
      let siblings: Block[] = blocks;
      for (let d = 0; d < depth; d++) {
        const parent = siblings.at(-1);
        if (parent?.type !== 'list') break;
        siblings = parent.items.at(-1)!.children;
      }
      const list = siblings.at(-1);
      const item = { parts, children: [] };
      if (list?.type === 'list' && list.ordered === ordered) list.items.push(item);
      else siblings.push({ type: 'list', ordered, items: [item] });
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

/** 줄을 차례로 넣으면 목록 줄의 들여쓰기와 번호를 준다. 번호는 단계마다 따로 센다 */
function listCounter() {
  let counts: number[] = [];
  return ({ kind, depth = 0 }: Line) => {
    if (kind !== 'bullet' && kind !== 'ordered') {
      counts = [];
      return { indent: '', n: 0 };
    }
    // 부모 없이 건너뛴 단계는 당긴다
    const d = Math.min(depth, counts.length);
    const n = kind === 'ordered' ? (counts[d] ?? 0) + 1 : 0;
    counts = [...counts.slice(0, d), n];
    return { indent: INDENT.repeat(d), n };
  };
}

export function serializeLines(lines: Line[]): string {
  const count = listCounter();
  return lines
    .map((line) => {
      const { kind, parts } = line;
      const { indent, n } = count(line);
      const body = serializeInline(parts);
      if (kind === 'bullet') return `${indent}- ${body}`;
      if (kind === 'ordered') return `${indent}${n}. ${body}`;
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
  const count = listCounter();
  return parseLines(src)
    .map((line) => {
      const { kind, parts } = line;
      const { indent, n } = count(line);
      const body = parts.map((s) => s.text).join('');
      if (kind === 'bullet') return `${indent}• ${body}`;
      if (kind === 'ordered') return `${indent}${n}. ${body}`;
      if (kind === 'quote') return quoteMark + body;
      return body;
    })
    .join('\n');
}
