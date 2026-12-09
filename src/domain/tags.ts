import type { Card, Project } from './types';

export const TAG_MAX = 30;

/** 앞의 # 와 공백 정리, TAG_MAX 자까지 (빈 문자열이면 무시) */
export const normalizeTag = (raw: string) =>
  raw.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').slice(0, TAG_MAX).trim();

export function tagCounts(p: Project): Map<string, number> {
  const count = new Map<string, number>();
  for (const c of Object.values(p.cards)) for (const t of c.tags ?? []) count.set(t, (count.get(t) ?? 0) + 1);
  return count;
}

/** 모든 태그 (많이 쓴 순, 같으면 이름순) */
export function allTags(p: Project): string[] {
  const count = tagCounts(p);
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
}

/** 이미 있는 이름으로 바꾸면 합쳐진다 */
export function renameTag(p: Project, from: string, to: string): Project {
  const name = normalizeTag(to);
  if (!name || name === from) return p;
  return mapTags(p, from, (tags) => [...new Set(tags.map((t) => (t === from ? name : t)))]);
}

export function deleteTag(p: Project, tag: string): Project {
  return mapTags(p, tag, (tags) => tags.filter((t) => t !== tag));
}

/** tag 가 있는 카드만 새 객체로 */
function mapTags(p: Project, tag: string, fn: (tags: string[]) => string[]): Project {
  const cards: Record<string, Card> = {};
  for (const c of Object.values(p.cards)) {
    if (!c.tags?.includes(tag)) {
      cards[c.id] = c;
      continue;
    }
    const tags = fn(c.tags);
    const { tags: _, ...rest } = c;
    cards[c.id] = tags.length ? { ...rest, tags } : rest;
  }
  return { ...p, cards };
}
