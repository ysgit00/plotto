import type { DraggableAttributes, useDraggable } from '@dnd-kit/core';
import type { KeyboardEvent } from 'react';

type Listeners = ReturnType<typeof useDraggable>['listeners'];

/** 카드 전체를 드래그 손잡이로 쓴다. 안쪽 버튼의 키 입력은 드래그를 시작하지 않는다. */
export function dragProps(listeners: Listeners, attributes: DraggableAttributes) {
  return {
    ...attributes,
    ...listeners,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target === e.currentTarget) listeners?.onKeyDown?.(e);
    },
  };
}
