import { newTimeline, setProjectSummary } from './project';
import { normalizeTag } from './tags';
import type { Card, Project, Timeline } from './types';

const FORMAT = 'plotto';
const SCHEMA_VERSION = 1;

type BackupFile = {
  format: typeof FORMAT;
  schemaVersion: number;
  exportedAt: string;
  project: Project;
};

export function exportProjectFile(p: Project): string {
  const file: BackupFile = {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    project: p,
  };
  return JSON.stringify(file, null, 2);
}

/** 파일 이름에 쓸 수 없는 문자를 _ 로, 비면 fallback */
export function safeFileName(name: string, fallback: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || fallback;
}

export function backupFileName(p: Project): string {
  return `${safeFileName(p.name, 'project')}.plotto.json`;
}

export class BackupError extends Error {}

/**
 * 백업 파일을 검증해 새 프로젝트로 만든다.
 * 기존 프로젝트를 덮어쓰지 않도록 프로젝트 id 는 항상 새로 발급한다.
 */
export function importProjectFile(text: string): Project {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('JSON 파일이 아닙니다.');
  }
  if (!isObject(data) || data.format !== FORMAT) throw new BackupError('Plotto 백업 파일이 아닙니다.');
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('더 새로운 버전의 Plotto 에서 만든 파일입니다.');
  }

  const p = data.project;
  if (!isObject(p) || typeof p.name !== 'string' || !isObject(p.cards) || !Array.isArray(p.timelines)) {
    throw new BackupError('프로젝트 데이터가 손상되었습니다.');
  }

  const cards: Record<string, Card> = {};
  for (const c of Object.values(p.cards)) {
    if (!isObject(c) || typeof c.id !== 'string' || typeof c.title !== 'string') {
      throw new BackupError('카드 데이터가 손상되었습니다.');
    }
    cards[c.id] = {
      id: c.id,
      title: c.title,
      description: typeof c.description === 'string' ? c.description : '',
      ...(c.kind === 'chapter' && { kind: 'chapter' as const }),
    };
    if (Array.isArray(c.tags)) {
      const tags = [...new Set(c.tags.filter((t): t is string => typeof t === 'string').map(normalizeTag).filter(Boolean))];
      if (tags.length) cards[c.id].tags = tags;
    }
  }

  const timelines: Timeline[] = p.timelines.map((t) => {
    if (!isObject(t) || typeof t.id !== 'string' || typeof t.name !== 'string' || !Array.isArray(t.items)) {
      throw new BackupError('타임라인 데이터가 손상되었습니다.');
    }
    const items = t.items
      .filter((i): i is { id: string; cardId: string } => isObject(i) && typeof i.id === 'string' && typeof i.cardId === 'string')
      // 없는 카드를 가리키는 배치는 버린다
      .filter((i) => cards[i.cardId])
      .map((i) => ({ id: i.id, cardId: i.cardId }));
    return { id: t.id, name: t.name, items };
  });

  const project: Project = {
    id: crypto.randomUUID(),
    name: p.name,
    version: 0,
    updatedAt: new Date().toISOString(),
    cards,
    timelines: timelines.length ? timelines : [newTimeline()],
  };
  return typeof p.summary === 'string' ? setProjectSummary(project, p.summary) : project;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
