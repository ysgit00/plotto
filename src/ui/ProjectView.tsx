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
import { CardDeleteDialog, CardEditor } from './CardEditor';
import { CardPool } from './CardPool';
import { ContextMenu } from './ContextMenu';
import { cx } from './cx';
import { downloadProject } from './download';
import { isPoolDragId } from './dragProps';
import { ExportView } from './ExportView';
import { useStoredNumber, useToast, useUndoShortcuts } from './hooks';
import { InlineEdit } from './InlineEdit';
import { MemoPane } from './MemoPane';
import { menuPoint } from './menuPoint';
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
  // 카드 id 또는 'new' · 'new-chapter'. at = 타임라인에서 열었으면 그 배치 id
  const [editing, setEditingState] = useState<{ id: string; at?: string } | null>(null);
  const setEditing = (id: string | null, at?: string) => setEditingState(id ? { id, at } : null);
  const [cardMenu, setCardMenu] = useState<{ itemId: string; cardId: string; x: number; y: number } | null>(null);
  const [poolMenu, setPoolMenu] = useState<{ cardId: string; x: number; y: number } | null>(null);
  const [deletingCard, setDeletingCard] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [managingTags, setManagingTags] = useState(false);
  const [deletingTimeline, setDeletingTimeline] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ cardId: string; fromPool: boolean } | null>(null);
  // 보관함 카드를 놓았을 땐 보관함으로 돌아가는 애니메이션을 끈다
  const [placedFromPool, setPlacedFromPool] = useState(false);
  const gapIndex = useDropGap(!!drag?.fromPool);
  const [pane, setPane] = useState<Pane>('timeline');
  /** 오른쪽 영역: 타임라인 또는 메모 */
  const [view, setView] = useState<'timeline' | 'memo'>('timeline');
  const [renamingTimeline, setRenamingTimeline] = useState(false);
  const [tabMenu, setTabMenu] = useState<{ x: number; y: number } | null>(null);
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
    setView('timeline');
    setRenamingTimeline(true);
  };

  const duplicateTimeline = () => {
    const id = s.duplicateTimeline(timeline.id);
    if (!id) return;
    setActiveTid(id);
    setView('timeline');
    setRenamingTimeline(true);
  };

  const editingCard = editing ? project.cards[editing.id] : undefined;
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
        <button type="button" className="primary" onClick={() => setExporting(true)} disabled={view === 'memo'}>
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
            onEdit={(id) => setEditing(id)}
            onAdd={place}
            onMenu={(cardId, at) => setPoolMenu({ cardId, ...at })}
            addDisabled={view === 'memo'}
            onHover={setHoverCardId}
          />
          <section className="timeline-col">
            <nav className="tabs">
              <button type="button" className="tab tab-memo" aria-pressed={view === 'memo'} aria-label="메모" title="메모" onClick={() => setView('memo')}>
                <Icon name="memo" />
              </button>
              {project.timelines.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="tab"
                  aria-pressed={view === 'timeline' && t.id === timeline.id}
                  onClick={() => {
                    setActiveTid(t.id);
                    setView('timeline');
                    setRenamingTimeline(false);
                  }}
                  onDoubleClick={() => setRenamingTimeline(true)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setActiveTid(t.id);
                    setView('timeline');
                    setRenamingTimeline(false);
                    setTabMenu(menuPoint(e));
                  }}
                >
                  {t.name}
                </button>
              ))}
              <button type="button" className="tab" onClick={addTimeline} aria-label="타임라인 추가">
                <Icon name="plus" />
              </button>
            </nav>
            {/* 보기를 바꾸면 스크롤은 맨 위부터 */}
            <div key={view} className={cx('pane', view === 'memo' ? 'memo-pane' : 'timeline-pane')}>
              {view === 'memo' ? (
                <MemoPane memo={project.memo ?? ''} onChange={s.setProjectMemo} />
              ) : (
                <div className="tl-frame" style={{ '--tl-w': `${cardWidth}px` } as React.CSSProperties}>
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
                    <span className="tl-actions">
                      <button type="button" className="icon-btn" aria-label="타임라인 복제" title="타임라인 복제" onClick={duplicateTimeline}>
                        <Icon name="copy" />
                      </button>
                      {project.timelines.length > 1 && (
                        <button type="button" className="icon-btn" aria-label="타임라인 삭제" title="타임라인 삭제" onClick={() => setDeletingTimeline(true)}>
                          <Icon name="trash" />
                        </button>
                      )}
                    </span>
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
                    onMenu={(itemId, cardId, at) => setCardMenu({ itemId, cardId, ...at })}
                  />
                </div>
              )}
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
          key={editing.id}
          card={editingCard}
          initialKind={editing.id === 'new-chapter' ? 'chapter' : undefined}
          usage={editingCard ? cardUsage(project, editingCard.id) : []}
          tagSuggestions={tags}
          onClose={() => setEditing(null)}
          onSave={(fields) => {
            if (editingCard) s.updateCard(editingCard.id, fields);
            else s.addCard(fields);
            setEditing(null);
          }}
          onSaveAsNew={
            editing.at
              ? (fields) => {
                  s.forkItem(timeline.id, editing.at!, fields);
                  setEditing(null);
                }
              : undefined
          }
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

      {tabMenu && (
        <ContextMenu
          x={tabMenu.x}
          y={tabMenu.y}
          onClose={() => setTabMenu(null)}
          items={[
            { label: '이름 변경', onSelect: () => setRenamingTimeline(true) },
            { label: '복제', onSelect: duplicateTimeline },
            { label: '삭제', danger: true, disabled: project.timelines.length < 2, onSelect: () => setDeletingTimeline(true) },
          ]}
        />
      )}

      {cardMenu && (
        <ContextMenu
          x={cardMenu.x}
          y={cardMenu.y}
          onClose={() => setCardMenu(null)}
          items={[
            { label: '편집', onSelect: () => setEditing(cardMenu.cardId, cardMenu.itemId) },
            {
              label: '새 카드로 분리',
              onSelect: () => {
                const id = s.forkItem(timeline.id, cardMenu.itemId);
                if (id) setEditing(id, cardMenu.itemId);
              },
            },
            { label: '타임라인에서 빼기', onSelect: () => s.removeItem(timeline.id, cardMenu.itemId) },
          ]}
        />
      )}

      {poolMenu && (
        <ContextMenu
          x={poolMenu.x}
          y={poolMenu.y}
          onClose={() => setPoolMenu(null)}
          items={[
            { label: '편집', onSelect: () => setEditing(poolMenu.cardId) },
            { label: '타임라인에 추가', disabled: view === 'memo', onSelect: () => place(poolMenu.cardId) },
            {
              label: '복제',
              onSelect: () => {
                const id = s.duplicateCard(poolMenu.cardId);
                if (id) setEditing(id);
              },
            },
            { label: '삭제', danger: true, separated: true, onSelect: () => setDeletingCard(poolMenu.cardId) },
          ]}
        />
      )}

      {deletingCard && (
        <CardDeleteDialog
          usage={cardUsage(project, deletingCard)}
          onCancel={() => setDeletingCard(null)}
          onConfirm={() => {
            s.deleteCard(deletingCard);
            setDeletingCard(null);
          }}
        />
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
