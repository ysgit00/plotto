import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as P from '../domain/project';
import * as T from '../domain/tags';
import type { Card, Note, Project } from '../domain/types';
import { STORAGE_KEY, storage } from './storage';

const HISTORY_LIMIT = 50;

type State = {
  projects: Record<string, Project>;
  currentProjectId: string | null;
  /** 되돌리기 기록 (저장 안 함) */
  past: Project[];
  future: Project[];
  /** 직전 편집의 묶음 키: 같은 키로 이어지는 편집은 되돌리기 한 칸 */
  mergeKey: string | null;
};

type Actions = {
  createProject: (name: string, summary?: string) => void;
  importProject: (project: Project) => void;
  openProject: (id: string | null) => void;
  deleteProject: (id: string) => void;
  renameProject: (name: string) => void;
  setProjectSummary: (summary: string) => void;

  addCard: (fields: Omit<Card, 'id'>) => void;
  updateCard: (cardId: string, patch: Partial<Omit<Card, 'id'>>) => void;
  deleteCard: (cardId: string) => void;
  /** 새 카드의 id */
  duplicateCard: (cardId: string) => string | undefined;
  /** 새 카드의 id */
  forkItem: (tid: string, itemId: string, fields?: Omit<Card, 'id'>) => string | undefined;
  renameTag: (from: string, to: string) => void;
  deleteTag: (tag: string) => void;

  addTimeline: (name: string) => string | undefined;
  duplicateTimeline: (tid: string) => string | undefined;
  moveTimeline: (from: number, to: number) => void;
  renameTimeline: (timelineId: string, name: string) => void;
  deleteTimeline: (timelineId: string) => void;
  placeCard: (timelineId: string, cardId: string, index?: number) => void;
  moveItem: (timelineId: string, from: number, to: number) => void;
  removeItem: (timelineId: string, itemId: string) => void;

  /** 새 메모의 id */
  addNote: (name: string) => string | undefined;
  /** mergeKey 가 같은 연속 편집은 되돌리기 한 칸으로 묶는다 */
  updateNote: (noteId: string, patch: Partial<Omit<Note, 'id'>>, mergeKey?: string) => void;
  deleteNote: (noteId: string) => void;

  undo: () => void;
  redo: () => void;
};

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      /** 현재 프로젝트에 domain 함수 적용 + version·updatedAt 갱신 */
      const edit = (fn: (p: Project) => Project, mergeKey?: string) =>
        set((s) => {
          const cur = s.currentProjectId ? s.projects[s.currentProjectId] : undefined;
          if (!cur) return s;
          const next = fn(cur);
          if (next === cur) return s;
          const merge = mergeKey !== undefined && mergeKey === s.mergeKey;
          return {
            projects: { ...s.projects, [cur.id]: stamp(next, cur) },
            past: merge ? s.past : [...s.past, cur].slice(-HISTORY_LIMIT),
            future: [],
            mergeKey: mergeKey ?? null,
          };
        });

      /** 기록의 스냅샷으로 교체. 되돌려도 version 은 계속 올린다 */
      const travel = (from: 'past' | 'future') =>
        set((s) => {
          const cur = s.currentProjectId ? s.projects[s.currentProjectId] : undefined;
          const snap = s[from].at(-1);
          if (!cur || !snap) return s;
          const to = from === 'past' ? 'future' : 'past';
          return {
            projects: { ...s.projects, [cur.id]: stamp(snap, cur) },
            [from]: s[from].slice(0, -1),
            [to]: [...s[to], cur],
            mergeKey: null,
          };
        });
      const fresh = { past: [], future: [], mergeKey: null };

      return {
        projects: {},
        currentProjectId: null,
        ...fresh,

        createProject: (name, summary) =>
          set((s) => {
            const p = P.createProject(name, summary);
            return { projects: { ...s.projects, [p.id]: p }, currentProjectId: p.id, ...fresh };
          }),
        importProject: (p) => set((s) => ({ projects: { ...s.projects, [p.id]: p } })),
        openProject: (id) => set({ currentProjectId: id, ...fresh }),
        deleteProject: (id) =>
          set((s) => {
            const { [id]: _removed, ...projects } = s.projects;
            return s.currentProjectId === id ? { projects, currentProjectId: null, ...fresh } : { projects };
          }),
        renameProject: (name) => edit((p) => P.renameProject(p, name)),
        setProjectSummary: (summary) => edit((p) => P.setProjectSummary(p, summary)),

        addCard: (fields) => edit((p) => P.addCard(p, fields)),
        updateCard: (cardId, patch) => edit((p) => P.updateCard(p, cardId, patch)),
        deleteCard: (cardId) => edit((p) => P.deleteCard(p, cardId)),
        duplicateCard: (cardId) => {
          edit((p) => P.duplicateCard(p, cardId));
          const { projects, currentProjectId } = get();
          const ids = Object.keys((currentProjectId && projects[currentProjectId]?.cards) || {});
          const i = ids.indexOf(cardId);
          return i === -1 ? undefined : ids[i + 1];
        },
        forkItem: (tid, itemId, fields) => {
          edit((p) => P.forkItem(p, tid, itemId, fields));
          const { projects, currentProjectId } = get();
          const p = currentProjectId ? projects[currentProjectId] : undefined;
          return p?.timelines.find((t) => t.id === tid)?.items.find((i) => i.id === itemId)?.cardId;
        },
        renameTag: (from, to) => edit((p) => T.renameTag(p, from, to)),
        deleteTag: (tag) => edit((p) => T.deleteTag(p, tag)),

        addTimeline: (name) => {
          edit((p) => P.addTimeline(p, name));
          const { projects, currentProjectId } = get();
          return currentProjectId ? projects[currentProjectId]?.timelines.at(-1)?.id : undefined;
        },
        duplicateTimeline: (tid) => {
          edit((p) => P.duplicateTimeline(p, tid));
          const { projects, currentProjectId } = get();
          const tls = currentProjectId ? projects[currentProjectId]?.timelines : undefined;
          const i = tls?.findIndex((t) => t.id === tid) ?? -1;
          return i === -1 ? undefined : tls?.[i + 1]?.id;
        },
        moveTimeline: (from, to) => edit((p) => P.moveTimeline(p, from, to)),
        renameTimeline: (tid, name) => edit((p) => P.renameTimeline(p, tid, name)),
        deleteTimeline: (tid) => edit((p) => P.deleteTimeline(p, tid)),
        placeCard: (tid, cardId, index) => edit((p) => P.placeCard(p, tid, cardId, index)),
        moveItem: (tid, from, to) => edit((p) => P.moveItem(p, tid, from, to)),
        removeItem: (tid, itemId) => edit((p) => P.removeItem(p, tid, itemId)),

        addNote: (name) => {
          edit((p) => P.addNote(p, name));
          const { projects, currentProjectId } = get();
          return currentProjectId ? projects[currentProjectId]?.notes.at(-1)?.id : undefined;
        },
        updateNote: (noteId, patch, mergeKey) => edit((p) => P.updateNote(p, noteId, patch), mergeKey),
        deleteNote: (noteId) => edit((p) => P.deleteNote(p, noteId)),

        undo: () => travel('past'),
        redo: () => travel('future'),
      };
    },
    {
      name: STORAGE_KEY,
      storage,
      // 2: memo → notes
      version: 2,
      migrate: (saved) => {
        const s = saved as Pick<State, 'projects' | 'currentProjectId'>;
        return { ...s, projects: Object.fromEntries(Object.entries(s.projects).map(([id, p]) => [id, P.migrateMemo(p)])) };
      },
      partialize: (s) => ({ projects: s.projects, currentProjectId: s.currentProjectId }),
    },
  ),
);

const stamp = (p: Project, cur: Project): Project => ({
  ...p,
  version: cur.version + 1,
  updatedAt: new Date().toISOString(),
});

export const useCurrentProject = () =>
  useStore((s) => (s.currentProjectId ? s.projects[s.currentProjectId] : undefined));
