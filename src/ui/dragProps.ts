import type { DraggableAttributes, useDraggable } from '@dnd-kit/core';
import type { KeyboardEvent } from 'react';

type Listeners = ReturnType<typeof useDraggable>['listeners'];

/** 카드 전체가 드래그 손잡이. 안쪽 버튼의 키 입력은 제외 */
export function dragProps(listeners: Listeners, attributes: DraggableAttributes) {
  return {
    ...attributes,
    ...listeners,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target === e.currentTarget) listeners?.onKeyDown?.(e);
    },
  };
}
