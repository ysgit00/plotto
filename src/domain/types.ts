export type Card = {
  id: string;
  title: string;
  /** 미니 Markdown (markdown.ts) */
  description: string;
  /** 챕터: 타임라인을 나누는 구분 헤더 (번호·중복 알림 없음) */
  kind?: 'chapter';
  tags?: string[];
};

export type TimelineItem = {
  /** 배치마다 고유 (같은 카드를 여러 번 놓아도 구분) */
  id: string;
  cardId: string;
};

export type Timeline = {
  id: string;
  name: string;
  items: TimelineItem[];
};

/** 자유 메모 */
export type Note = {
  id: string;
  name: string;
  /** 미니 Markdown + 소제목 */
  content: string;
};

export type Project = {
  id: string;
  name: string;
  /** 한 줄 설명 (서식 없음, 없으면 키 생략) */
  summary?: string;
  version: number;
  updatedAt: string;
  cards: Record<string, Card>;
  timelines: Timeline[];
  /** 항상 하나 이상 */
  notes: Note[];
};
