import type { DraggableAttributes, UniqueIdentifier, useDraggable } from '@dnd-kit/core';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

type Listeners = ReturnType<typeof useDraggable>['listeners'];

/** 보관함 카드의 드래그 id 앞머리 (타임라인 배치 id 와 구분) */
export const POOL_PREFIX = 'pool:';
export const isPoolDragId = (id: UniqueIdentifier) => String(id).startsWith(POOL_PREFIX);

/** 누른 곳 (끌고 나서 오는 클릭을 거르려고) */
let downAt = { x: 0, y: 0 };
let downType = '';

/** 터치 길게 누르기로 온 우클릭인지 (카드는 길게 누르면 드래그라 메뉴를 띄우지 않는다) */
export const isTouchContextMenu = (e: MouseEvent) => downType === 'touch' && !!(e.clientX || e.clientY);

/** 카드 전체가 드래그 손잡이 + 누르면 onClick. 안쪽 버튼은 제 동작만 */
export function dragProps(listeners: Listeners, attributes: DraggableAttributes, onClick: () => void) {
  return {
    ...attributes,
    ...listeners,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target === e.currentTarget) listeners?.onKeyDown?.(e);
    },
    onPointerDown: (e: PointerEvent) => {
      downAt = { x: e.clientX, y: e.clientY };
      downType = e.pointerType;
    },
    onClick: (e: MouseEvent) => {
      if ((e.target as Element).closest('button')) return;
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
      onClick();
    },
  };
}
