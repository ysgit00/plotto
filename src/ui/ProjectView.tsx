import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useEffect, useState } from 'react';
import { cardUsage, countByCard, SUMMARY_MAX } from '../domain/project';
import { allTags, tagCounts } from '../domain/tags';
import type { Project } from '../domain/types';
import { useStore } from '../store/useStore';
import { CardEditor } from './CardEditor';
import { CardPool, POOL_PREFIX } from './CardPool';
import { downloadProject } from './download';
import { ExportView } from './ExportView';
import { useStoredNumber, useToast, useUndoShortcuts } from './hooks';
import { InlineEdit } from './InlineEdit';
import { ConfirmDialog } from './Modal';
import { TagManager } from './TagManager';
import { TIMELINE_DROP_ID, TimelineView } from './TimelineView';
import { WidthHandle } from './WidthHandle';
import { Icon } from './Icon';

type Pane = 'pool' | 'timeline';
const DEFAULT_CARD_WIDTH = 720;

export function ProjectView({ project }: { project: Project }) {
  const s = useStore();
  const [activeTid, setActiveTid] = useState(project.timelines[0]?.id ?? '');
  /** 편집 중인 카드 id, 또는 새로 만들 때 'new' / 'new-chapter' */
  const [editing, setEditing] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [managingTags, setManagingTags] = useState(false);
  const [deletingTimeline, setDeletingTimeline] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  // 보관함 카드를 타임라인에 놓으면 원래 자리(보관함)로 돌아가는 애니메이션을 끈다
  const [placedFromPool, setPlacedFromPool] = useState(false);
  const [gapIndex, setGapIndex] = useState<number | null>(null);
  const [draggingFromPool, setDraggingFromPool] = useState(false);
  const [pane, setPane] = useState<Pane>('timeline');
  const [renamingTimeline, setRenamingTimeline] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [toast, showToast] = useToast();
  const [cardWidth, setCardWidth] = useStoredNumber('plotto.cardWidth', DEFAULT_CARD_WIDTH);
  useUndoShortcuts(s.undo, s.redo);

  const timeline = project.timelines.find((t) => t.id === activeTid) ?? project.timelines[0];
  const counts = countByCard(timeline);
  const cards = Object.values(project.cards);
  const tags = allTags(project);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // 모바일: 길게 눌러야 드래그 시작 → 일반 스와이프는 스크롤
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** 배치 + 중복이면 알림 (결정 1) */
  const place = (cardId: string, index?: number) => {
    const existing = timeline.items.findIndex((i) => i.cardId === cardId);
    s.placeCard(timeline.id, cardId, index);
    if (existing !== -1 && project.cards[cardId]?.kind !== 'chapter') showToast(`이미 ${existing + 1}번째에 있는 카드입니다`);
  };

  const onDragStart = (e: DragStartEvent) => {
    setDraggingCardId((e.active.data.current?.cardId as string) ?? null);
    setDraggingFromPool(String(e.active.id).startsWith(POOL_PREFIX));
  };

  // 보관함 카드를 끄는 동안 실제 포인터 위치로 들어갈 자리를 계산 (스크롤 시에도 갱신)
  useEffect(() => {
    if (!draggingFromPool) return;
    let last: { x: number; y: number } | null = null;
    const update = () => last && setGapIndex(gapIndexAt(last.x, last.y));
    const onMove = (e: PointerEvent | TouchEvent) => {
      const pt = 'touches' in e ? e.touches[0] : e;
      if (!pt) return;
      last = { x: pt.clientX, y: pt.clientY };
      update();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('scroll', update, true);
    };
  }, [draggingFromPool]);

  const resetDrag = () => {
    setDraggingCardId(null);
    setDraggingFromPool(false);
    setGapIndex(null);
  };

  const onDragCancel = () => {
    resetDrag();
    setPlacedFromPool(false);
  };

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    resetDrag();
    setPlacedFromPool(String(active.id).startsWith(POOL_PREFIX) && (gapIndex !== null || (!!over && activatorEvent instanceof KeyboardEvent)));
    if (!over) return;
    const overIndex = over.id === TIMELINE_DROP_ID ? undefined : timeline.items.findIndex((i) => i.id === over.id);

    if (String(active.id).startsWith(POOL_PREFIX)) {
      // 포인터 드래그는 타임라인 영역 안에서 놓았을 때만 배치. 키보드 드래그는 over 기준
      if (gapIndex === null && !(activatorEvent instanceof KeyboardEvent)) return;
      place(active.data.current?.cardId as string, gapIndex ?? (overIndex === -1 ? undefined : overIndex));
      return;
    }
    const from = timeline.items.findIndex((i) => i.id === active.id);
    const to = overIndex ?? timeline.items.length - 1;
    if (from !== -1 && to !== -1) s.moveItem(timeline.id, from, to);
  };

  const addTimeline = () => {
    const id = s.addTimeline(`타임라인 ${project.timelines.length + 1}`);
    if (!id) return;
    setActiveTid(id);
    setRenamingTimeline(true);
  };

  const editingCard = editing ? project.cards[editing] : undefined;
  const draggingCard = draggingCardId ? project.cards[draggingCardId] : undefined;

  return (
    <div className="project">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="프로젝트 목록" onClick={() => s.openProject(null)}>
          <Icon name="back" />
        </button>
        <div className="project-heading grow">
          <h1>
            <InlineEdit value={project.name} label="프로젝트 이름" onSave={s.renameProject} />
          </h1>
          <InlineEdit
            className="project-summary"
            value={project.summary ?? ''}
            label="프로젝트 설명"
            placeholder="설명 추가"
            maxLength={SUMMARY_MAX}
            onSave={s.setProjectSummary}
          />
        </div>
        <button type="button" className="icon-btn" aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" onClick={s.undo} disabled={!s.past.length}>
          <Icon name="undo" />
        </button>
        <button type="button" className="icon-btn" aria-label="다시 실행" title="다시 실행 (Ctrl+Shift+Z)" onClick={s.redo} disabled={!s.future.length}>
          <Icon name="redo" />
        </button>
        <button type="button" onClick={() => downloadProject(project)} title="백업 파일 내려받기">
          백업
        </button>
        <button type="button" className="primary" onClick={() => setExporting(true)}>
          출력
        </button>
      </header>

      <nav className="pane-switch">
        <button type="button" className={pane === 'pool' ? 'is-active' : ''} onClick={() => setPane('pool')}>
          보관함 ({cards.length})
        </button>
        <button type="button" className={pane === 'timeline' ? 'is-active' : ''} onClick={() => setPane('timeline')}>
          타임라인 ({timeline.items.length})
        </button>
      </nav>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={onDragCancel}>
        <div className="panes" data-pane={pane}>
          <CardPool
            cards={cards}
            tags={tags}
            usage={counts}
            onNew={() => setEditing('new')}
            onNewChapter={() => setEditing('new-chapter')}
            onManageTags={() => setManagingTags(true)}
            onEdit={setEditing}
            onAdd={(cardId) => place(cardId)}
            onHover={setHoverCardId}
          />
          <section className="timeline-col">
            <nav className="tabs">
              {project.timelines.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={t.id === timeline.id ? 'tab is-active' : 'tab'}
                  onClick={() => {
                    setActiveTid(t.id);
                    setRenamingTimeline(false);
                  }}
                  onDoubleClick={() => setRenamingTimeline(true)}
                  onContextMenu={(e) => {
                    if (project.timelines.length < 2) return;
                    e.preventDefault();
                    setActiveTid(t.id);
                    setDeletingTimeline(true);
                  }}
                  title="더블클릭: 이름 변경 · 우클릭: 삭제"
                >
                  {t.name}
                </button>
              ))}
              <button type="button" className="tab" onClick={addTimeline} aria-label="타임라인 추가">
                <Icon name="plus" />
              </button>
            </nav>
            <div className="pane timeline-pane" style={{ '--tl-w': `${cardWidth}px` } as React.CSSProperties}>
              <div className="tl-frame">
                <WidthHandle width={cardWidth} min={360} max={1400} defaultWidth={DEFAULT_CARD_WIDTH} onChange={setCardWidth} />
                <header className="pane-header">
                  <h2 className="tl-name">
                    <InlineEdit
                      value={timeline.name}
                      label="타임라인 이름"
                      editing={renamingTimeline}
                      onEditingChange={setRenamingTimeline}
                      onSave={(name) => s.renameTimeline(timeline.id, name)}
                    />
                  </h2>
                  {project.timelines.length > 1 && (
                    <button type="button" className="icon-btn tl-delete" aria-label="타임라인 삭제" title="타임라인 삭제" onClick={() => setDeletingTimeline(true)}>
                      <Icon name="trash" />
                    </button>
                  )}
                  <div className="segmented icons push-right" role="group" aria-label="카드 표시">
                    <button type="button" aria-pressed={showDescription} aria-label="상세 설명 보이기" title="상세 설명 보이기" onClick={() => setShowDescription(true)}>
                      <Icon name="detail" />
                    </button>
                    <button type="button" aria-pressed={!showDescription} aria-label="제목만" title="제목만" onClick={() => setShowDescription(false)}>
                      <Icon name="compact" />
                    </button>
                  </div>
                </header>
                <TimelineView
                  showDescription={showDescription}
                  timeline={timeline}
                  cards={project.cards}
                  counts={counts}
                  highlightCardId={hoverCardId}
                  gapIndex={gapIndex}
                  onHover={setHoverCardId}
                  onEdit={setEditing}
                  onRemove={(itemId) => s.removeItem(timeline.id, itemId)}
                />
              </div>
            </div>
          </section>
        </div>
        <DragOverlay dropAnimation={placedFromPool ? null : undefined}>
          {draggingCard && (
            <div className={['card', 'overlay', draggingCard.kind === 'chapter' && 'is-chapter'].filter(Boolean).join(' ')}>
              <span className="card-title">{draggingCard.title || '(제목 없음)'}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {toast && <div className="toast">{toast}</div>}

      {editing && (
        <CardEditor
          key={editing}
          card={editingCard}
          initialKind={editing === 'new-chapter' ? 'chapter' : undefined}
          usage={editingCard ? cardUsage(project, editingCard.id) : []}
          tagSuggestions={tags}
          onClose={() => setEditing(null)}
          onSave={(fields) => {
            if (editingCard) s.updateCard(editingCard.id, fields);
            else s.addCard(fields);
            setEditing(null);
          }}
          onDelete={() => {
            if (editingCard) s.deleteCard(editingCard.id);
            setEditing(null);
          }}
        />
      )}

      {managingTags && (
        <TagManager
          tags={tags}
          counts={tagCounts(project)}
          onRename={s.renameTag}
          onDelete={s.deleteTag}
          onClose={() => setManagingTags(false)}
        />
      )}

      {exporting && (
        <ExportView project={project} timelineId={timeline.id} onClose={() => setExporting(false)} />
      )}

      {deletingTimeline && (
        <ConfirmDialog
          title="타임라인 삭제"
          onCancel={() => setDeletingTimeline(false)}
          onConfirm={() => {
            s.deleteTimeline(timeline.id);
            setDeletingTimeline(false);
          }}
        >
          <p>
            <strong>{timeline.name}</strong> 을(를) 삭제합니다. 카드는 보관함에 그대로 남습니다.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

/** 포인터가 타임라인 영역 안이면 카드 중심선 기준으로 들어갈 자리, 밖이면 null (transform 영향 없는 offsetTop 사용) */
function gapIndexAt(x: number, y: number): number | null {
  const pane = document.querySelector<HTMLElement>('.timeline-pane');
  const list = pane?.querySelector<HTMLElement>('.timeline');
  if (!pane || !list) return null;
  const r = pane.getBoundingClientRect();
  if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
  const top = list.getBoundingClientRect().top;
  let i = 0;
  for (const el of list.querySelectorAll<HTMLElement>(':scope > .card')) {
    if (y - top < el.offsetTop + el.offsetHeight / 2) break;
    i++;
  }
  return i;
}
