import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as P from '../domain/project';
import * as T from '../domain/tags';
import type { Card, Project } from '../domain/types';
import { STORAGE_KEY, storage } from './storage';

const HISTORY_LIMIT = 50;

type State = {
  projects: Record<string, Project>;
  currentProjectId: string | null;
  /** 현재 프로젝트의 되돌리기 기록 (메모리 전용, 저장 안 함) */
  past: Project[];
  future: Project[];
};

type Actions = {
  createProject: (name: string) => void;
  importProject: (project: Project) => void;
  openProject: (id: string | null) => void;
  deleteProject: (id: string) => void;
  renameProject: (name: string) => void;
  setProjectSummary: (summary: string) => void;

  addCard: (fields: Omit<Card, 'id'>) => void;
  updateCard: (cardId: string, patch: Partial<Omit<Card, 'id'>>) => void;
  deleteCard: (cardId: string) => void;
  renameTag: (from: string, to: string) => void;
  deleteTag: (tag: string) => void;

  /** 새 타임라인 id 를 돌려준다 */
  addTimeline: (name: string) => string | undefined;
  renameTimeline: (timelineId: string, name: string) => void;
  deleteTimeline: (timelineId: string) => void;
  placeCard: (timelineId: string, cardId: string, index?: number) => void;
  moveItem: (timelineId: string, from: number, to: number) => void;
  removeItem: (timelineId: string, itemId: string) => void;

  undo: () => void;
  redo: () => void;
};

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      /** 현재 프로젝트에 domain 함수를 적용하고 version·updatedAt 을 올린다 */
      const edit = (fn: (p: Project) => Project) =>
        set((s) => {
          const cur = s.currentProjectId ? s.projects[s.currentProjectId] : undefined;
          if (!cur) return s;
          const next = fn(cur);
          if (next === cur) return s;
          return {
            projects: { ...s.projects, [cur.id]: stamp(next, cur) },
            past: [...s.past, cur].slice(-HISTORY_LIMIT),
            future: [],
          };
        });

      /** 기록에서 꺼낸 스냅샷으로 교체. version 은 계속 증가시켜 v2 동기화 때 충돌 판단이 꼬이지 않게 한다 */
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
          };
        });
      const fresh = { past: [], future: [] };

      return {
        projects: {},
        currentProjectId: null,
        ...fresh,

        createProject: (name) =>
          set((s) => {
            const p = P.createProject(name);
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
        renameTag: (from, to) => edit((p) => T.renameTag(p, from, to)),
        deleteTag: (tag) => edit((p) => T.deleteTag(p, tag)),

        addTimeline: (name) => {
          edit((p) => P.addTimeline(p, name));
          const { projects, currentProjectId } = get();
          return currentProjectId ? projects[currentProjectId]?.timelines.at(-1)?.id : undefined;
        },
        renameTimeline: (tid, name) => edit((p) => P.renameTimeline(p, tid, name)),
        deleteTimeline: (tid) => edit((p) => P.deleteTimeline(p, tid)),
        placeCard: (tid, cardId, index) => edit((p) => P.placeCard(p, tid, cardId, index)),
        moveItem: (tid, from, to) => edit((p) => P.moveItem(p, tid, from, to)),
        removeItem: (tid, itemId) => edit((p) => P.removeItem(p, tid, itemId)),

        undo: () => travel('past'),
        redo: () => travel('future'),
      };
    },
    {
      name: STORAGE_KEY,
      storage,
      version: 1,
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
