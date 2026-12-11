import { closestCenter, DndContext, MouseSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { useEffect, useRef } from 'react';
import type { Timeline } from '../domain/types';
import { Icon } from './Icon';
import { menuPoint } from './menuPoint';

type Props = {
  timelines: Timeline[];
  /** 메모를 보는 중이면 null */
  activeId: string | null;
  memoOpen: boolean;
  onMemo: () => void;
  onSelect: (tid: string) => void;
  onRename: () => void;
  onMenu: (tid: string, at: { x: number; y: number }) => void;
  onMove: (from: number, to: number) => void;
  onAdd: () => void;
};

/** 메모 + 타임라인 탭 + ＋. 탭은 마우스로 끌어 순서를 바꾼다 (터치는 가로 스크롤이라 메뉴로) */
export function TimelineTabs({ timelines, activeId, memoOpen, onMemo, onSelect, onRename, onMenu, onMove, onAdd }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }));

  // 선택된 탭이 가려져 있으면 보이는 데까지 스크롤
  useEffect(() => {
    if (!activeId) return;
    navRef.current?.querySelector(`[data-tid="${activeId}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [activeId, timelines.length]);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const ids = timelines.map((t) => t.id);
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <nav ref={navRef} className="tabs">
      <button type="button" className="tab tab-memo" aria-pressed={memoOpen} aria-label="메모" title="메모" onClick={onMemo}>
        <Icon name="memo" />
      </button>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={timelines.map((t) => t.id)} strategy={horizontalListSortingStrategy}>
          {timelines.map((t) => (
            <Tab key={t.id} timeline={t} active={t.id === activeId} onSelect={onSelect} onRename={onRename} onMenu={onMenu} />
          ))}
        </SortableContext>
      </DndContext>
      <button type="button" className="tab tab-add" onClick={onAdd} aria-label="타임라인 추가">
        <Icon name="plus" />
      </button>
    </nav>
  );
}

type TabProps = Pick<Props, 'onSelect' | 'onRename' | 'onMenu'> & { timeline: Timeline; active: boolean };

function Tab({ timeline, active, onSelect, onRename, onMenu }: TabProps) {
  // attributes 는 쓰지 않는다: 키보드 드래그가 없고 role·aria-pressed 를 덮어쓰기 때문
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: timeline.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className="tab"
      data-tid={timeline.id}
      aria-pressed={active}
      style={{ transform: transform ? `translate3d(${transform.x}px, 0, 0)` : undefined, transition, zIndex: isDragging ? 1 : undefined }}
      {...listeners}
      onClick={() => onSelect(timeline.id)}
      onDoubleClick={onRename}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(timeline.id, menuPoint(e));
      }}
    >
      {timeline.name}
    </button>
  );
}
