import { createJSONStorage } from 'zustand/middleware';

/** 저장소 교체 지점: StateStorage(getItem/setItem/removeItem)면 무엇이든 */
export const storage = createJSONStorage(() => localStorage);
export const STORAGE_KEY = 'plotto';
