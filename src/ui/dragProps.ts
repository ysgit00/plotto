import type { DraggableAttributes, useDraggable } from '@dnd-kit/core';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

type Listeners = ReturnType<typeof useDraggable>['listeners'];

/** 누른 곳 (끌고 나서 오는 클릭을 거르려고) */
let downAt = { x: 0, y: 0 };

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
    },
    onClick: (e: MouseEvent) => {
      if ((e.target as Element).closest('button')) return;
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
      onClick();
    },
  };
}
