import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as P from '../domain/project';
import * as T from '../domain/tags';
import type { Card, Project } from '../domain/types';
import { STORAGE_KEY, storage } from './storage';

type State = {
  projects: Record<string, Project>;
  currentProjectId: string | null;
};

type Actions = {
  createProject: (name: string) => void;
  importProject: (project: Project) => void;
  openProject: (id: string | null) => void;
  deleteProject: (id: string) => void;
  renameProject: (name: string) => void;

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
          const stamped = { ...next, version: cur.version + 1, updatedAt: new Date().toISOString() };
          return { projects: { ...s.projects, [cur.id]: stamped } };
        });

      return {
        projects: {},
        currentProjectId: null,

        createProject: (name) =>
          set((s) => {
            const p = P.createProject(name);
            return { projects: { ...s.projects, [p.id]: p }, currentProjectId: p.id };
          }),
        importProject: (p) => set((s) => ({ projects: { ...s.projects, [p.id]: p } })),
        openProject: (id) => set({ currentProjectId: id }),
        deleteProject: (id) =>
          set((s) => {
            const { [id]: _removed, ...projects } = s.projects;
            return { projects, currentProjectId: s.currentProjectId === id ? null : s.currentProjectId };
          }),
        renameProject: (name) => edit((p) => P.renameProject(p, name)),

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
      };
    },
    { name: STORAGE_KEY, storage, version: 1 },
  ),
);

export const useCurrentProject = () =>
  useStore((s) => (s.currentProjectId ? s.projects[s.currentProjectId] : undefined));
