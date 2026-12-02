import type { Card, Project } from './types';

/** 앞의 # 와 공백을 정리. 빈 문자열이면 무시 대상 */
export const normalizeTag = (raw: string) => raw.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ');

/** 태그별 사용 카드 수 */
export function tagCounts(p: Project): Map<string, number> {
  const count = new Map<string, number>();
  for (const c of Object.values(p.cards)) for (const t of c.tags ?? []) count.set(t, (count.get(t) ?? 0) + 1);
  return count;
}

/** 프로젝트의 모든 태그 (사용 빈도 내림차순, 같으면 이름순) */
export function allTags(p: Project): string[] {
  const count = tagCounts(p);
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
}

/** 모든 카드의 태그를 바꾼다. 이미 있는 이름으로 바꾸면 합쳐진다. */
export function renameTag(p: Project, from: string, to: string): Project {
  const name = normalizeTag(to);
  if (!name || name === from) return p;
  return mapTags(p, from, (tags) => [...new Set(tags.map((t) => (t === from ? name : t)))]);
}

export function deleteTag(p: Project, tag: string): Project {
  return mapTags(p, tag, (tags) => tags.filter((t) => t !== tag));
}

/** tag 를 가진 카드만 고친다 (나머지 카드는 같은 객체 유지) */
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

/** 태그 이름으로 정해지는 색상(hue) — 같은 태그는 항상 같은 색 */
export function tagHue(tag: string): number {
  let h = 0;
  for (const ch of tag) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}
