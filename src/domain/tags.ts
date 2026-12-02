import type { Project } from './types';

/** 앞의 # 와 공백을 정리. 빈 문자열이면 무시 대상 */
export const normalizeTag = (raw: string) => raw.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ');

/** 프로젝트의 모든 태그 (사용 빈도 내림차순, 같으면 이름순) */
export function allTags(p: Project): string[] {
  const count = new Map<string, number>();
  for (const c of Object.values(p.cards)) for (const t of c.tags ?? []) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
}

/** 태그 이름으로 정해지는 색상(hue) — 같은 태그는 항상 같은 색 */
export function tagHue(tag: string): number {
  let h = 0;
  for (const ch of tag) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}
