import { createJSONStorage } from 'zustand/middleware';

/**
 * 저장소 교체 지점. v0 은 localStorage, v2 에서 Supabase 구현으로 바꾼다.
 * StateStorage(getItem/setItem/removeItem)를 만족하면 무엇이든 끼울 수 있다.
 */
export const storage = createJSONStorage(() => localStorage);
export const STORAGE_KEY = 'plotto';
