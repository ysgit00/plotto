export type Card = {
  id: string;
  title: string;
  /** 미니 Markdown: **굵게**, *이탤릭*, ~~취소선~~, "- " 불릿, "1. " 번호 목록 (markdown.ts) */
  description: string;
  /** 챕터 카드: 타임라인을 막/장으로 나누는 구분 헤더 (번호·중복 경고 없음) */
  kind?: 'chapter';
  tags?: string[];
};

export type TimelineItem = {
  /** 배치마다 고유 — 같은 카드를 중복 배치해도 구분된다 */
  id: string;
  cardId: string;
};

export type Timeline = {
  id: string;
  name: string;
  items: TimelineItem[];
};

export type Project = {
  id: string;
  name: string;
  /** 목록에서 구분하기 위한 한 줄 설명 (서식 없음, 없으면 키 자체가 없다) */
  summary?: string;
  version: number;
  updatedAt: string;
  cards: Record<string, Card>;
  timelines: Timeline[];
};
