import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { parseLines, serializeLines, type Inline, type Line, type LineKind } from '../domain/markdown';

/**
 * 서식이 바로 보이는 설명 편집기.
 * contentEditable + 브라우저 내장 서식 명령(execCommand)을 쓰고, 값은 Markdown 문자열로 주고받는다.
 * execCommand 는 deprecated 표시가 있지만 대체 API 가 없고 모든 주요 브라우저가 지원한다.
 */

type Command = 'bold' | 'italic' | 'strikeThrough' | 'insertUnorderedList' | 'insertOrderedList';

const TOOLS: { cmd: Command; label: string; title: string }[] = [
  { cmd: 'bold', label: 'B', title: '굵게 (Ctrl+B)' },
  { cmd: 'italic', label: 'I', title: '이탤릭 (Ctrl+I)' },
  { cmd: 'strikeThrough', label: 'S', title: '취소선 (Ctrl+Shift+X)' },
  { cmd: 'insertUnorderedList', label: '•', title: '불릿 목록 (Ctrl+Shift+8, 줄 앞에서 "- ")' },
  { cmd: 'insertOrderedList', label: '1.', title: '번호 목록 (Ctrl+Shift+7, 줄 앞에서 "1. ")' },
];

const SHORTCUTS: Record<string, Command> = {
  KeyB: 'bold',
  KeyI: 'italic',
  'shift+KeyX': 'strikeThrough',
  'shift+Digit8': 'insertUnorderedList',
  'shift+Digit7': 'insertOrderedList',
};

type Props = { value: string; onChange: (markdown: string) => void; placeholder?: string };

export function RichTextEditor({ value, onChange, placeholder }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Partial<Record<Command, boolean>>>({});
  const [empty, setEmpty] = useState(!value);
  const initialValue = useRef(value);

  // 처음 한 번만 Markdown → DOM. 이후 DOM 이 원본이고 입력마다 Markdown 으로 내보낸다.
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
      setActive(Object.fromEntries(TOOLS.map((t) => [t.cmd, document.queryCommandState(t.cmd)])));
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
    document.execCommand(cmd);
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
    if (e.key === ' ' && ref.current && autoFormat(ref.current)) {
      e.preventDefault();
      emit();
    }
  };

  return (
    <div className="rte">
      <div className="toolbar">
        {TOOLS.map((t) => (
          <button
            key={t.cmd}
            type="button"
            title={t.title}
            className={`tool-${t.cmd} ${active[t.cmd] ? 'is-active' : ''}`}
            onMouseDown={(e) => e.preventDefault()} // 편집기의 선택 영역 유지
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
        data-empty={empty}
        data-placeholder={placeholder}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          // 외부 서식은 버리고 텍스트만
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}

/** 줄 맨 앞에서 "- " / "* " → 불릿, "1. " → 번호 목록. 바꿨으면 true */
function autoFormat(root: HTMLElement): boolean {
  const sel = document.getSelection();
  if (!sel?.isCollapsed || !sel.anchorNode || !root.contains(sel.anchorNode)) return false;
  const anchor = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode.parentElement;
  const li = anchor?.closest('li');
  if (li && root.contains(li)) return false;

  // 커서를 감싼 가장 안쪽 줄(div/p). 없으면 편집기 자체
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
      : null;
  if (!cmd) return false;

  sel.removeAllRanges();
  sel.addRange(before);
  document.execCommand('delete');
  document.execCommand(cmd);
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
  let list = null as HTMLElement | null;
  for (const { kind, parts } of lines) {
    if (kind === 'text') {
      list = null;
      const div = document.createElement('div');
      div.append(parts.length ? inlineToDom(parts) : document.createElement('br'));
      frag.append(div);
      continue;
    }
    const tag = kind === 'ordered' ? 'OL' : 'UL';
    if (list?.tagName !== tag) {
      list = document.createElement(tag);
      frag.append(list);
    }
    const li = document.createElement('li');
    li.append(inlineToDom(parts));
    list.append(li);
  }
  return frag;
}

type Style = { bold: boolean; italic: boolean; strike: boolean };
const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'PRE']);

/** 편집기 DOM → 줄 목록. 브라우저마다 다른 마크업(b/strong, div/br 등)을 흡수한다. */
function domToLines(root: HTMLElement): Line[] {
  const lines: Line[] = [];
  let cur: Line = { kind: 'text', parts: [] };
  const flush = () => {
    lines.push(cur);
    cur = { kind: 'text', parts: [] };
  };
  const startBlock = (kind: LineKind = 'text') => {
    if (cur.parts.length) flush();
    cur.kind = kind;
  };

  const walk = (node: Node, style: Style, listKind: LineKind) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/[\n\u200b]/g, '').replace(/\u00a0/g, ' ');
      if (text) cur.parts.push({ text, ...pick(style) });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const tag = node.tagName;
    if (tag === 'BR') {
      flush();
      cur.kind = 'text';
      return;
    }

    const next = { ...style };
    const css = node.style;
    if (tag === 'B' || tag === 'STRONG' || css.fontWeight === 'bold' || Number(css.fontWeight) >= 600) next.bold = true;
    if (css.fontWeight === 'normal' || css.fontWeight === '400') next.bold = false;
    if (tag === 'I' || tag === 'EM' || css.fontStyle === 'italic') next.italic = true;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || css.textDecoration.includes('line-through')) next.strike = true;

    const kids = () => node.childNodes.forEach((c) => walk(c, next, listKind));
    if (tag === 'UL' || tag === 'OL') {
      startBlock();
      node.childNodes.forEach((c) => walk(c, next, tag === 'OL' ? 'ordered' : 'bullet'));
    } else if (tag === 'LI') {
      startBlock(listKind === 'text' ? 'bullet' : listKind);
      kids();
      if (cur.parts.length) flush();
    } else if (BLOCK_TAGS.has(tag)) {
      startBlock();
      kids();
      if (cur.parts.length) flush();
    } else kids();
  };

  root.childNodes.forEach((c) => walk(c, { bold: false, italic: false, strike: false }, 'text'));
  if (cur.parts.length) flush();
  while (lines.length && lines.at(-1)!.parts.length === 0) lines.pop();
  return lines;
}

const pick = (s: Style): Omit<Inline, 'text'> => ({
  ...(s.bold && { bold: true }),
  ...(s.italic && { italic: true }),
  ...(s.strike && { strike: true }),
});
