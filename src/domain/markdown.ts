/**
 * 미니 Markdown: **굵게**, *이탤릭*, ~~취소선~~, "- " 불릿, "1. " 번호 목록.
 * 서식 기호는 켜고 끄는 토글로 읽는다 → 중첩(***굵게+이탤릭***)도 처리된다.
 * HTML 을 만들지 않고 구조만 돌려주므로 렌더링 측에서 XSS 걱정이 없다.
 */

export type Inline = { text: string; bold?: boolean; italic?: boolean; strike?: boolean };
export type Style = { bold: boolean; italic: boolean; strike: boolean };

/** 켜진 서식만 담은 Inline 조각 (꺼진 서식은 필드를 두지 않는다) */
export const inlinePart = (text: string, s: Style): Inline => ({
  text,
  ...(s.bold && { bold: true }),
  ...(s.italic && { italic: true }),
  ...(s.strike && { strike: true }),
});
export type LineKind = 'text' | 'bullet' | 'ordered';
export type Line = { kind: LineKind; parts: Inline[] };
export type Block =
  | { type: 'paragraph'; lines: Inline[][] }
  | { type: 'list'; ordered: boolean; items: Inline[][] };

const BULLET = /^\s*[-*]\s+/;
const ORDERED = /^\s*\d+[.)]\s+/;
const ESCAPABLE = new Set(['\\', '*', '~', '-', '.', ')']);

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
    if (BULLET.test(line)) return { kind: 'bullet', parts: parseInline(line.replace(BULLET, '')) };
    if (ORDERED.test(line)) return { kind: 'ordered', parts: parseInline(line.replace(ORDERED, '')) };
    return { kind: 'text', parts: parseInline(line) };
  });
}

/** 표시용 블록: 연속된 목록 줄은 하나의 목록, 빈 줄은 문단 구분 */
export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let breakPara = true;
  for (const { kind, parts } of parseLines(src)) {
    const prev = blocks.at(-1);
    if (kind !== 'text') {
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
    // 항상 ** → * → ~~ 순서로 내보내야 parseInline 이 같은 순서로 읽는다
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
      // 일반 줄이 목록 기호로 시작하면 목록으로 읽히지 않게 이스케이프
      if (BULLET.test(body)) return body.replace(/^(\s*)-/, '$1\\-');
      if (ORDERED.test(body)) return body.replace(/^(\s*\d+)([.)])/, '$1\\$2');
      return body;
    })
    .join('\n')
    .replace(/\n+$/, '');
}

/** 서식 기호를 걷어낸 일반 텍스트 (불릿은 "•", 번호 목록은 번호 유지) */
export function toPlainText(src: string): string {
  let n = 0;
  return parseLines(src)
    .map(({ kind, parts }) => {
      n = kind === 'ordered' ? n + 1 : 0;
      const body = parts.map((s) => s.text).join('');
      if (kind === 'bullet') return `• ${body}`;
      if (kind === 'ordered') return `${n}. ${body}`;
      return body;
    })
    .join('\n');
}
