import { createProject, newNote } from './project';
import { normalizeTag } from './tags';
import type { Card, Note, Project, Timeline } from './types';

const FORMAT = 'plotto';
/** 2: memo → notes */
const SCHEMA_VERSION = 2;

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

export class BackupError extends Error {}

/** 백업 파일을 검증해 새 프로젝트로 (id 는 새로 발급해 덮어쓰지 않는다) */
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
      .filter((i) => cards[i.cardId])
      .map((i) => ({ id: i.id, cardId: i.cardId }));
    return { id: t.id, name: t.name, items };
  });

  // 버전 1 은 메모가 하나(memo)
  const rawNotes: unknown[] = Array.isArray(p.notes) ? p.notes : typeof p.memo === 'string' ? [newNote(undefined, p.memo)] : [];
  const notes: Note[] = rawNotes.map((n) => {
    if (!isObject(n) || typeof n.id !== 'string' || typeof n.name !== 'string' || typeof n.content !== 'string') {
      throw new BackupError('메모 데이터가 손상되었습니다.');
    }
    return { id: n.id, name: n.name, content: n.content };
  });

  const project = createProject(p.name, typeof p.summary === 'string' ? p.summary : '');
  return {
    ...project,
    cards,
    timelines: timelines.length ? timelines : project.timelines,
    notes: notes.length ? notes : project.notes,
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
