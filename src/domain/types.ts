export type Card = {
  id: string;
  title: string;
  /** 간단 Markdown: **굵게**, *이탤릭*, "- " 불릿 */
  description: string;
  /** 섹션 카드: 타임라인을 막/장으로 나누는 구분 헤더 (번호·중복 경고 없음) */
  kind?: 'section';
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
  version: number;
  updatedAt: string;
  cards: Record<string, Card>;
  timelines: Timeline[];
};
