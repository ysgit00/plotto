import { toPlainText } from './markdown';
import type { Card, Project, Timeline } from './types';

const newId = () => crypto.randomUUID();

export const newTimeline = (name = '타임라인 1'): Timeline => ({ id: newId(), name, items: [] });

export function createProject(name: string): Project {
  return {
    id: newId(),
    name,
    version: 0,
    updatedAt: new Date().toISOString(),
    cards: {},
    timelines: [newTimeline()],
  };
}

export function renameProject(p: Project, name: string): Project {
  return { ...p, name };
}

export const SUMMARY_MAX = 80;

/** 한 줄 설명. 공백뿐이면 지운다 */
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

/** 카드와, 모든 타임라인에서의 배치를 함께 제거 */
export function deleteCard(p: Project, cardId: string): Project {
  const { [cardId]: _removed, ...cards } = p.cards;
  return {
    ...p,
    cards,
    timelines: p.timelines.map((t) => ({ ...t, items: t.items.filter((i) => i.cardId !== cardId) })),
  };
}

export type CardUsage = { timelineId: string; timelineName: string; count: number };

/** 카드가 쓰인 타임라인과 배치 개수 (삭제 경고용) */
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

/** 프로젝트에는 타임라인이 항상 하나 이상 있다: 마지막 하나는 지우지 않는다 */
export function deleteTimeline(p: Project, timelineId: string): Project {
  if (p.timelines.length < 2) return p;
  return { ...p, timelines: p.timelines.filter((t) => t.id !== timelineId) };
}

/** index 위치에 카드를 배치. index 가 범위를 벗어나면 끝에 추가 */
export function placeCard(p: Project, timelineId: string, cardId: string, index?: number): Project {
  if (!p.cards[cardId]) return p;
  return mapTimeline(p, timelineId, (t) => {
    const at = index === undefined || index < 0 || index > t.items.length ? t.items.length : index;
    const items = [...t.items];
    items.splice(at, 0, { id: newId(), cardId });
    return { ...t, items };
  });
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

/** 타임라인 안에서 카드별 배치 횟수 (중복 배지용) */
export function countByCard(t: Timeline): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of t.items) counts.set(i.cardId, (counts.get(i.cardId) ?? 0) + 1);
  return counts;
}

function mapTimeline(p: Project, timelineId: string, fn: (t: Timeline) => Timeline): Project {
  return { ...p, timelines: p.timelines.map((t) => (t.id === timelineId ? fn(t) : t)) };
}

/** 보관함 검색: 제목·상세 설명(서식 제외)·태그에서 대소문자 무시, 공백으로 나눈 단어가 모두 들어 있으면 일치 */
export function cardMatches(card: Card, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [card.title, toPlainText(card.description), ...(card.tags ?? []).map((t) => `#${t}`)].join('\n').toLowerCase();
  return words.every((w) => hay.includes(w));
}
