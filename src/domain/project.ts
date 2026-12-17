import { toPlainText } from './markdown';
import type { Card, Note, Project, Timeline } from './types';

const newId = () => crypto.randomUUID();

export const newTimeline = (name = '타임라인 1'): Timeline => ({ id: newId(), name, items: [] });
export const newNote = (name = '메모 1', content = ''): Note => ({ id: newId(), name, content });

export function createProject(name: string, summary = ''): Project {
  return setProjectSummary({
    id: newId(),
    name,
    version: 0,
    updatedAt: new Date().toISOString(),
    cards: {},
    timelines: [newTimeline()],
    notes: [newNote()],
  }, summary);
}

export function renameProject(p: Project, name: string): Project {
  return { ...p, name };
}

export const SUMMARY_MAX = 80;
export const TITLE_MAX = 100;

/** 공백뿐이면 지운다 */
export function setProjectSummary(p: Project, summary: string): Project {
  const { summary: _old, ...rest } = p;
  const next = summary.replace(/\s+/g, ' ').trim().slice(0, SUMMARY_MAX);
  return next ? { ...rest, summary: next } : rest;
}

// ── 카드 ────────────────────────────────────────────

export function addCard(p: Project, fields: Omit<Card, 'id'>): Project {
  const card: Card = { id: newId(), ...fields };
  return { ...p, cards: { ...p.cards, [card.id]: card } };
}

export function updateCard(p: Project, cardId: string, patch: Partial<Omit<Card, 'id'>>): Project {
  const card = p.cards[cardId];
  if (!card) return p;
  return { ...p, cards: { ...p.cards, [cardId]: { ...card, ...patch } } };
}

/** 보관함에서 원본 바로 뒤에 "(사본)" 을 만든다 (배치는 그대로) */
export function duplicateCard(p: Project, cardId: string): Project {
  const src = p.cards[cardId];
  if (!src) return p;
  const card: Card = { ...src, id: newId(), title: `${src.title} (사본)` };
  const entries = Object.entries(p.cards);
  const i = entries.findIndex(([id]) => id === cardId);
  return { ...p, cards: Object.fromEntries(entries.toSpliced(i + 1, 0, [card.id, card])) };
}

/** 배치 하나만 새 카드로 갈라낸다 (원본 카드와 다른 배치는 그대로). fields 가 없으면 원본을 "(사본)" 으로 복사 */
export function forkItem(p: Project, timelineId: string, itemId: string, fields?: Omit<Card, 'id'>): Project {
  const item = p.timelines.find((t) => t.id === timelineId)?.items.find((i) => i.id === itemId);
  const src = item && p.cards[item.cardId];
  if (!src) return p;
  const { id: _id, ...copy } = src;
  const card: Card = { id: newId(), ...(fields ?? { ...copy, title: `${src.title} (사본)` }) };
  return mapTimeline({ ...p, cards: { ...p.cards, [card.id]: card } }, timelineId, (t) => ({
    ...t,
    items: t.items.map((i) => (i.id === itemId ? { ...i, cardId: card.id } : i)),
  }));
}

/** 모든 타임라인의 배치도 함께 제거 */
export function deleteCard(p: Project, cardId: string): Project {
  const { [cardId]: _removed, ...cards } = p.cards;
  return {
    ...p,
    cards,
    timelines: p.timelines.map((t) => ({ ...t, items: t.items.filter((i) => i.cardId !== cardId) })),
  };
}

export type CardUsage = { timelineId: string; timelineName: string; count: number };

/** 타임라인별 배치 개수 (삭제 경고용) */
export function cardUsage(p: Project, cardId: string): CardUsage[] {
  return p.timelines
    .map((t) => ({
      timelineId: t.id,
      timelineName: t.name,
      count: t.items.filter((i) => i.cardId === cardId).length,
    }))
    .filter((u) => u.count > 0);
}

// ── 타임라인 ────────────────────────────────────────

export function addTimeline(p: Project, name: string): Project {
  return { ...p, timelines: [...p.timelines, newTimeline(name)] };
}

export function renameTimeline(p: Project, timelineId: string, name: string): Project {
  return mapTimeline(p, timelineId, (t) => ({ ...t, name }));
}

/** 배치만 복사하고 카드는 공유한다. 원본 바로 뒤에 둔다 */
export function duplicateTimeline(p: Project, timelineId: string): Project {
  const i = p.timelines.findIndex((t) => t.id === timelineId);
  if (i === -1) return p;
  const src = p.timelines[i];
  const names = new Set(p.timelines.map((t) => t.name));
  let name = `${src.name} (사본)`;
  for (let n = 2; names.has(name); n++) name = `${src.name} (사본 ${n})`;
  const copy: Timeline = { id: newId(), name, items: src.items.map((it) => ({ id: newId(), cardId: it.cardId })) };
  return { ...p, timelines: p.timelines.toSpliced(i + 1, 0, copy) };
}

/** 마지막 타임라인은 지우지 않는다 */
export function deleteTimeline(p: Project, timelineId: string): Project {
  if (p.timelines.length < 2) return p;
  return { ...p, timelines: p.timelines.filter((t) => t.id !== timelineId) };
}

/** index 가 범위 밖이면 끝에 추가 */
export function placeCard(p: Project, timelineId: string, cardId: string, index?: number): Project {
  if (!p.cards[cardId]) return p;
  return mapTimeline(p, timelineId, (t) => {
    const at = index === undefined || index < 0 || index > t.items.length ? t.items.length : index;
    const items = [...t.items];
    items.splice(at, 0, { id: newId(), cardId });
    return { ...t, items };
  });
}

export type CompareMark = {
  /** 양쪽에 다 있는 카드 중 몇 번째인지 (챕터 제외) */
  no?: number;
  /** 상대편에서 같은 카드의 첫 번호 */
  otherNo?: number;
  /** 상대편에 없는 카드 */
  only: boolean;
};

/** 두 타임라인 비교: 배치 id → 표시 정보. 번호는 양쪽에 다 있는 카드에만 매겨 순서 차이만 드러낸다 */
export function compareMarks(p: Project, a: Timeline, b: Timeline): Map<string, CompareMark> {
  const inA = new Set(a.items.map((i) => i.cardId));
  const inB = new Set(b.items.map((i) => i.cardId));
  const numbered = (t: Timeline, other: Set<string>) => {
    const firstNo = new Map<string, number>();
    const noByItem = new Map<string, number>();
    let n = 0;
    for (const it of t.items) {
      if (p.cards[it.cardId]?.kind === 'chapter' || !other.has(it.cardId)) continue;
      noByItem.set(it.id, ++n);
      if (!firstNo.has(it.cardId)) firstNo.set(it.cardId, n);
    }
    return { firstNo, noByItem };
  };
  const mine = numbered(a, inB).noByItem;
  const theirs = numbered(b, inA).firstNo;
  return new Map(a.items.map((it) => [it.id, { no: mine.get(it.id), otherNo: theirs.get(it.cardId), only: !inB.has(it.cardId) }]));
}

export function moveTimeline(p: Project, from: number, to: number): Project {
  const n = p.timelines.length;
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return p;
  const timelines = [...p.timelines];
  const [moved] = timelines.splice(from, 1);
  timelines.splice(to, 0, moved);
  return { ...p, timelines };
}

export function moveItem(p: Project, timelineId: string, from: number, to: number): Project {
  return mapTimeline(p, timelineId, (t) => {
    if (from === to || from < 0 || to < 0 || from >= t.items.length || to >= t.items.length) return t;
    const items = [...t.items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    return { ...t, items };
  });
}

export function removeItem(p: Project, timelineId: string, itemId: string): Project {
  return mapTimeline(p, timelineId, (t) => ({ ...t, items: t.items.filter((i) => i.id !== itemId) }));
}

export function countByCard(t: Timeline): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of t.items) counts.set(i.cardId, (counts.get(i.cardId) ?? 0) + 1);
  return counts;
}

function mapTimeline(p: Project, timelineId: string, fn: (t: Timeline) => Timeline): Project {
  return { ...p, timelines: p.timelines.map((t) => (t.id === timelineId ? fn(t) : t)) };
}

// ── 메모 ────────────────────────────────────────────

/** 메모가 하나(memo)뿐이던 때의 프로젝트를 notes 로 옮긴다 */
export function migrateMemo(old: Omit<Project, 'notes'> & { memo?: string; notes?: Note[] }): Project {
  const { memo, notes, ...rest } = old;
  return { ...rest, notes: notes?.length ? notes : [newNote(undefined, memo)] };
}

export function addNote(p: Project, name: string): Project {
  return { ...p, notes: [...p.notes, newNote(name)] };
}

export function updateNote(p: Project, noteId: string, patch: Partial<Omit<Note, 'id'>>): Project {
  const note = p.notes.find((n) => n.id === noteId);
  if (!note) return p;
  const next = { ...note, ...patch };
  if (next.name === note.name && next.content === note.content) return p;
  return { ...p, notes: p.notes.map((n) => (n === note ? next : n)) };
}

/** 마지막 메모는 지우지 않는다 */
export function deleteNote(p: Project, noteId: string): Project {
  if (p.notes.length < 2) return p;
  return { ...p, notes: p.notes.filter((n) => n.id !== noteId) };
}

/** 공백으로 나눈 단어가 제목·설명·#태그에 모두 있으면 일치 (대소문자 무시) */
export function cardMatches(card: Card, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [card.title, toPlainText(card.description), ...(card.tags ?? []).map((t) => `#${t}`)].join('\n').toLowerCase();
  return words.every((w) => hay.includes(w));
}
