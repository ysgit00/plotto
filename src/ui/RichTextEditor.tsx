import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { inlinePart, MAX_DEPTH, parseLines, serializeLines, type Inline, type Line, type LineKind, type Style } from '../domain/markdown';
import { cx } from './cx';

/**
 * 서식이 바로 보이는 설명 편집기 (contentEditable + execCommand, 값은 Markdown).
 * execCommand 는 deprecated 지만 대체 API 가 없고 주요 브라우저가 모두 지원한다.
 */

/** quote·heading 말고는 execCommand 이름 */
type Command = 'bold' | 'italic' | 'strikeThrough' | 'insertUnorderedList' | 'insertOrderedList' | 'quote' | 'heading';

const TOOLS: { cmd: Command; label: string; title: string }[] = [
  { cmd: 'bold', label: 'B', title: '굵게 (Ctrl+B)' },
  { cmd: 'italic', label: 'I', title: '이탤릭 (Ctrl+I)' },
  { cmd: 'strikeThrough', label: 'S', title: '취소선 (Ctrl+Shift+X)' },
  { cmd: 'insertUnorderedList', label: '•', title: '불릿 목록 (Ctrl+Shift+8, 줄 앞에서 "- ", 들여쓰기 Tab)' },
  { cmd: 'insertOrderedList', label: '1.', title: '번호 목록 (Ctrl+Shift+7, 줄 앞에서 "1. ", 들여쓰기 Tab)' },
  { cmd: 'quote', label: '“', title: '인용 (줄 앞에서 "> ")' },
  { cmd: 'heading', label: 'H', title: '소제목 (줄 앞에서 "## ")' },
];

/** formatBlock 으로 켜고 끄는 줄 서식 */
const BLOCK_CMD: Partial<Record<Command, string>> = { quote: 'blockquote', heading: 'h2' };

/** 커서가 tag 블록 안에 있나 */
const inBlock = (tag: string) => {
  const node = document.getSelection()?.anchorNode;
  const el = node instanceof Element ? node : node?.parentElement;
  return !!el?.closest(`.rte-body ${tag}`);
};

function exec(cmd: Command) {
  const tag = BLOCK_CMD[cmd];
  if (tag) document.execCommand('formatBlock', false, inBlock(tag) ? 'div' : tag);
  else document.execCommand(cmd);
}

const SHORTCUTS: Record<string, Command> = {
  KeyB: 'bold',
  KeyI: 'italic',
  'shift+KeyX': 'strikeThrough',
  'shift+Digit8': 'insertUnorderedList',
  'shift+Digit7': 'insertOrderedList',
};

type Props = {
  value: string;
  onChange: (markdown: string) => void;
  label: string;
  placeholder?: string;
  /** 소제목 허용 (메모) */
  headings?: boolean;
  className?: string;
};

export function RichTextEditor({ value, onChange, label, placeholder, headings = false, className }: Props) {
  const tools = headings ? TOOLS : TOOLS.filter((t) => t.cmd !== 'heading');
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Partial<Record<Command, boolean>>>({});
  const [empty, setEmpty] = useState(!value);
  const initialValue = useRef(value);

  // 처음 한 번만 Markdown → DOM. 이후엔 DOM 이 원본
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.replaceChildren(linesToDom(parseLines(initialValue.current)));
    document.execCommand('defaultParagraphSeparator', false, 'div');
  }, []);

  useEffect(() => {
    const update = () => {
      const sel = document.getSelection();
      if (!sel?.anchorNode || !ref.current?.contains(sel.anchorNode)) return;
      setActive(Object.fromEntries(TOOLS.map((t) => [t.cmd, BLOCK_CMD[t.cmd] ? inBlock(BLOCK_CMD[t.cmd]!) : document.queryCommandState(t.cmd)])));
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    const md = serializeLines(domToLines(el));
    setEmpty(md === '');
    onChange(md);
  };

  const run = (cmd: Command) => {
    ref.current?.focus();
    exec(cmd);
    emit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const cmd = SHORTCUTS[(e.shiftKey ? 'shift+' : '') + e.code];
      if (cmd) {
        e.preventDefault();
        run(cmd);
      }
      return;
    }
    if (e.key === 'Tab' && !e.altKey && ref.current) {
      const items = selectedItems(ref.current);
      if (!items.length) return; // 목록 밖에서는 다음 요소로 이동
      e.preventDefault();
      if (shiftItems(ref.current, items, e.shiftKey)) emit();
      return;
    }
    if (e.key === ' ' && ref.current && autoFormat(ref.current, headings)) {
      e.preventDefault();
      emit();
    }
  };

  return (
    <div className={cx('rte', className)}>
      <div className="toolbar">
        {tools.map((t) => (
          <button
            key={t.cmd}
            type="button"
            title={t.title}
            className={cx(`tool-${t.cmd}`, active[t.cmd] && 'is-active')}
            onMouseDown={(e) => e.preventDefault()} // 선택 영역 유지
            onClick={() => run(t.cmd)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="rte-body md"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline
        aria-label={label}
        data-empty={empty}
        data-placeholder={placeholder}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          // 텍스트만
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}

/** 선택에 걸친 목록 항목 */
function selectedItems(root: HTMLElement): HTMLLIElement[] {
  const sel = document.getSelection();
  if (!sel?.rangeCount || !root.contains(sel.anchorNode)) return [];
  const range = sel.getRangeAt(0);
  return [...root.querySelectorAll('li')].filter((li) => range.intersectsNode(li));
}

const isList = (el: Element | null) => el?.tagName === 'UL' || el?.tagName === 'OL';

/** 보이는 단계. 부모 항목 없이 겹친 목록(부모만 밖으로 뺐을 때)은 세지 않는다 (CSS 도 들여 쓰지 않음) */
const depthOf = (li: HTMLElement) => {
  let depth = 0;
  for (let el = li.parentElement; el && isList(el.parentElement); el = el.parentElement) {
    if (el.previousElementSibling) depth++;
  }
  return depth;
};

/** 목록 항목을 한 단계 안(또는 밖)으로. 옮길 수 없으면 false */
function shiftItems(root: HTMLElement, items: HTMLLIElement[], out: boolean): boolean {
  if (out) {
    const before = depthOf(items[0]);
    if (items.some((li) => depthOf(li) === 0)) return false;
    // 겹친 목록에서는 보이는 단계가 줄 때까지
    for (let i = 0; i < MAX_DEPTH; i++) {
      document.execCommand('outdent');
      const first = selectedItems(root)[0];
      if (!first || depthOf(first) < before) break;
    }
    return true;
  }
  // 첫 항목은 위에 부모가 될 항목이 있어야 한다
  if (!items[0].previousElementSibling || items.some((li) => depthOf(li) >= MAX_DEPTH - 1)) return false;
  return document.execCommand('indent');
}

/** 줄 맨 앞 "- "·"* " → 불릿, "1. " → 번호 목록, "> " → 인용, "## " → 소제목. 바꿨으면 true */
function autoFormat(root: HTMLElement, headings: boolean): boolean {
  const sel = document.getSelection();
  if (!sel?.isCollapsed || !sel.anchorNode || !root.contains(sel.anchorNode)) return false;
  const anchor = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode.parentElement;
  const li = anchor?.closest('li');
  if (li && root.contains(li)) return false;

  // 커서를 감싼 가장 안쪽 줄 (없으면 편집기)
  let block: Node = sel.anchorNode;
  while (block !== root && !(block instanceof HTMLElement && BLOCK_TAGS.has(block.tagName)) && block.parentNode) {
    block = block.parentNode;
  }

  const before = document.createRange();
  before.setStart(block, 0);
  before.setEnd(sel.anchorNode, sel.anchorOffset);
  const marker = before.toString();
  const cmd: Command | null = /^[-*]$/.test(marker)
    ? 'insertUnorderedList'
    : /^\d+\.$/.test(marker)
      ? 'insertOrderedList'
      : marker === '>'
        ? 'quote'
        : marker === '##' && headings
          ? 'heading'
          : null;
  if (!cmd) return false;

  sel.removeAllRanges();
  sel.addRange(before);
  document.execCommand('delete');
  exec(cmd);
  return true;
}

// ── Markdown 줄 ↔ DOM ─────────────────────────────

function inlineToDom(parts: Inline[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const p of parts) {
    let node: Node = document.createTextNode(p.text);
    for (const [on, tag] of [
      [p.strike, 's'],
      [p.italic, 'i'],
      [p.bold, 'b'],
    ] as const) {
      if (!on) continue;
      const wrap = document.createElement(tag);
      wrap.append(node);
      node = wrap;
    }
    frag.append(node);
  }
  return frag;
}

function linesToDom(lines: Line[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  // 이어지는 목록·인용 줄은 한 묶음 (인용은 줄마다 div)
  let list = null as HTMLElement | null;
  // 열려 있는 목록들 (바깥 → 안)
  let lists: HTMLElement[] = [];
  for (const { kind, parts, depth = 0 } of lines) {
    if (kind !== 'bullet' && kind !== 'ordered') lists = [];
    if (kind === 'heading') {
      const h = document.createElement('h2');
      h.append(parts.length ? inlineToDom(parts) : document.createElement('br'));
      frag.append(h);
      list = null;
      continue;
    }
    if (kind === 'text' || kind === 'quote') {
      const div = document.createElement('div');
      div.append(parts.length ? inlineToDom(parts) : document.createElement('br'));
      if (kind === 'text') {
        list = null;
        frag.append(div);
        continue;
      }
      if (list?.tagName !== 'BLOCKQUOTE') {
        list = document.createElement('blockquote');
        frag.append(list);
      }
      list.append(div);
      continue;
    }
    const tag = kind === 'ordered' ? 'OL' : 'UL';
    list = null;
    lists = lists.slice(0, depth + 1);
    if (lists.length <= depth || lists[depth].tagName !== tag) {
      lists = lists.slice(0, depth);
      const el = document.createElement(tag);
      // execCommand('indent') 처럼 하위 목록은 li 가 아니라 목록 바로 아래에
      (lists.at(-1) ?? frag).append(el);
      lists.push(el);
    }
    const li = document.createElement('li');
    li.append(parts.length ? inlineToDom(parts) : document.createElement('br'));
    lists[depth].append(li);
  }
  return frag;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'PRE']);

/** 편집기 DOM → 줄 목록 (브라우저마다 다른 마크업 흡수) */
function domToLines(root: HTMLElement): Line[] {
  const lines: Line[] = [];
  let cur: Line = { kind: 'text', parts: [] };
  const flush = () => {
    lines.push(cur);
    cur = { kind: 'text', parts: [] };
  };
  const startBlock = (kind: LineKind, depth = 0) => {
    if (cur.parts.length) flush();
    cur = { kind, parts: [], ...(depth && { depth }) };
  };

  /** listKind: 목록 안이면 그 종류, 인용 안이면 'quote'. depth: 목록 단계 */
  const walk = (node: Node, style: Style, listKind: LineKind, depth = -1) => {
    const plain = listKind === 'quote' ? 'quote' : 'text';
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/[\n\u200b]/g, '').replace(/\u00a0/g, ' ');
      if (text) cur.parts.push(inlinePart(text, style));
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === 'BR') {
      flush();
      cur.kind = plain;
      return;
    }

    const next = { ...style };
    const css = node.style;
    if (tag === 'B' || tag === 'STRONG' || css.fontWeight === 'bold' || Number(css.fontWeight) >= 600) next.bold = true;
    if (css.fontWeight === 'normal' || css.fontWeight === '400') next.bold = false;
    if (tag === 'I' || tag === 'EM' || css.fontStyle === 'italic') next.italic = true;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || css.textDecoration.includes('line-through')) next.strike = true;

    const kids = () => node.childNodes.forEach((c) => walk(c, next, listKind, depth));
    if (tag === 'UL' || tag === 'OL') {
      startBlock(plain);
      node.childNodes.forEach((c) => walk(c, next, tag === 'OL' ? 'ordered' : 'bullet', depth + 1));
    } else if (tag === 'LI') {
      startBlock(listKind === 'ordered' ? 'ordered' : 'bullet', Math.max(depth, 0));
      kids();
      if (cur.parts.length) flush();
    } else if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      startBlock('heading');
      kids();
      // 빈 소제목의 <br> 이 이미 줄을 끝냈으면 다시 넣지 않는다
      if (cur.kind === 'heading') flush();
      cur.kind = plain;
    } else if (tag === 'BLOCKQUOTE') {
      startBlock('quote');
      node.childNodes.forEach((c) => walk(c, next, 'quote'));
      if (cur.parts.length) flush();
      cur.kind = plain;
    } else if (BLOCK_TAGS.has(tag)) {
      startBlock(plain);
      kids();
      if (cur.parts.length) flush();
    } else kids();
  };

  root.childNodes.forEach((c) => walk(c, { bold: false, italic: false, strike: false }, 'text'));
  if (cur.parts.length) flush();
  while (lines.length && lines.at(-1)!.parts.length === 0) lines.pop();
  return lines;
}
