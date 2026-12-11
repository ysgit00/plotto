import type { MouseEvent } from 'react';

/** 우클릭 메뉴를 띄울 곳. 키보드(메뉴 키)로 열면 좌표가 없으니 요소 왼쪽 아래 */
export function menuPoint(e: MouseEvent<Element>) {
  if (e.clientX || e.clientY) return { x: e.clientX, y: e.clientY };
  const r = e.currentTarget.getBoundingClientRect();
  return { x: r.left, y: r.bottom };
}
