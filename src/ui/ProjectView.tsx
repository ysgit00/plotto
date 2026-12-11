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
import { useState } from 'react';
import { cardUsage, countByCard, SUMMARY_MAX } from '../domain/project';
import { sortTags, tagCounts } from '../domain/tags';
import type { Project } from '../domain/types';
import { useStore } from '../store/useStore';
import { CardEditor } from './CardEditor';
import { CardPool } from './CardPool';
import { cx } from './cx';
import { downloadProject } from './download';
import { isPoolDragId } from './dragProps';
import { ExportView } from './ExportView';
import { useStoredNumber, useToast, useUndoShortcuts } from './hooks';
import { InlineEdit } from './InlineEdit';
import { ConfirmDialog } from './Modal';
import { TagManager } from './TagManager';
import { TIMELINE_DROP_ID, TimelineView } from './TimelineView';
import { useDropGap } from './useDropGap';
import { WidthHandle } from './WidthHandle';
import { Icon } from './Icon';

type Pane = 'pool' | 'timeline';
const DEFAULT_CARD_WIDTH = 720;

export function ProjectView({ project }: { project: Project }) {
  // 액션은 바뀌지 않으므로 구독 없이, 되돌리기 가능 여부만 구독
  const s = useStore.getState();
  const canUndo = useStore((st) => st.past.length > 0);
  const canRedo = useStore((st) => st.future.length > 0);
  const [activeTid, setActiveTid] = useState(project.timelines[0]?.id ?? '');
  /** 카드 id, 또는 'new' / 'new-chapter' */
  const [editing, setEditing] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [managingTags, setManagingTags] = useState(false);
  const [deletingTimeline, setDeletingTimeline] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ cardId: string; fromPool: boolean } | null>(null);
  // 보관함 카드를 놓았을 땐 보관함으로 돌아가는 애니메이션을 끈다
  const [placedFromPool, setPlacedFromPool] = useState(false);
  const gapIndex = useDropGap(!!drag?.fromPool);
  const [pane, setPane] = useState<Pane>('timeline');
  const [renamingTimeline, setRenamingTimeline] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [showTags, setShowTags] = useState(true);
  const [toast, showToast] = useToast();
  const [cardWidth, setCardWidth] = useStoredNumber('plotto.cardWidth', DEFAULT_CARD_WIDTH);
  useUndoShortcuts(s.undo, s.redo);

  const timeline = project.timelines.find((t) => t.id === activeTid) ?? project.timelines[0];
  const counts = countByCard(timeline);
  const cards = Object.values(project.cards);
  const tagCount = tagCounts(project);
  const tags = sortTags(tagCount);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // 모바일: 길게 눌러야 드래그 (스와이프는 스크롤)
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** 배치, 중복이면 알림 */
  const place = (cardId: string, index?: number) => {
    const existing = timeline.items.findIndex((i) => i.cardId === cardId);
    s.placeCard(timeline.id, cardId, index);
    if (existing !== -1 && project.cards[cardId]?.kind !== 'chapter') showToast(`이미 ${existing + 1}번째에 있는 카드입니다`);
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setDrag({ cardId: active.data.current?.cardId as string, fromPool: isPoolDragId(active.id) });
  };

  const onDragCancel = () => {
    setDrag(null);
    setPlacedFromPool(false);
  };

  const onDragEnd = ({ active, over, activatorEvent }: DragEndEvent) => {
    setDrag(null);
    const fromPool = isPoolDragId(active.id);
    // 보관함 카드: 포인터는 타임라인 안에서 놓을 때만, 키보드는 over 기준
    const poolDrop = fromPool && (gapIndex !== null || (!!over && activatorEvent instanceof KeyboardEvent));
    setPlacedFromPool(poolDrop);
    if (!over) return;
    const overIndex = over.id === TIMELINE_DROP_ID ? undefined : timeline.items.findIndex((i) => i.id === over.id);

    if (fromPool) {
      if (poolDrop) place(active.data.current?.cardId as string, gapIndex ?? (overIndex === -1 ? undefined : overIndex));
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
  const draggingCard = drag ? project.cards[drag.cardId] : undefined;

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
        <button type="button" className="icon-btn" aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" onClick={s.undo} disabled={!canUndo}>
          <Icon name="undo" />
        </button>
        <button type="button" className="icon-btn" aria-label="다시 실행" title="다시 실행 (Ctrl+Shift+Z)" onClick={s.redo} disabled={!canRedo}>
          <Icon name="redo" />
        </button>
        <button type="button" className="icon-btn" aria-label="백업 파일 내려받기" title="백업 파일 내려받기" onClick={() => downloadProject(project)}>
          <Icon name="download" />
        </button>
        <button type="button" className="primary" onClick={() => setExporting(true)}>
          출력
        </button>
      </header>

      <nav className="pane-switch">
        <button type="button" className="tab" aria-pressed={pane === 'pool'} onClick={() => setPane('pool')}>
          보관함 ({cards.length})
        </button>
        <button type="button" className="tab" aria-pressed={pane === 'timeline'} onClick={() => setPane('timeline')}>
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
            onAdd={place}
            onHover={setHoverCardId}
          />
          <section className="timeline-col">
            <nav className="tabs">
              {project.timelines.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="tab"
                  aria-pressed={t.id === timeline.id}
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
                  <label className="switch push-right">
                    태그
                    <input type="checkbox" role="switch" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} />
                  </label>
                  <label className="switch">
                    상세 설명
                    <input type="checkbox" role="switch" checked={showDescription} onChange={(e) => setShowDescription(e.target.checked)} />
                  </label>
                </header>
                <TimelineView
                  showDescription={showDescription}
                  showTags={showTags}
                  timeline={timeline}
                  cards={project.cards}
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
            <div className={cx('card', 'overlay', draggingCard.kind === 'chapter' && 'is-chapter')}>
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
          counts={tagCount}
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
