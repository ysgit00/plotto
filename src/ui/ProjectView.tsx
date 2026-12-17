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
import { cardUsage, compareMarks, countByCard, SUMMARY_MAX } from '../domain/project';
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
import { ConfirmDialog } from './Modal';
import { TagManager } from './TagManager';
import { TimelineTabs } from './TimelineTabs';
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
  // 카드 id 또는 'new' · 'new-chapter'. at = 타임라인에서 열었으면 그 배치 id
  const [editing, setEditingState] = useState<{ id: string; at?: string } | null>(null);
  const setEditing = (id: string | null, at?: string) => setEditingState(id ? { id, at } : null);
  // readOnly = 비교 화면의 카드 (편집만)
  const [cardMenu, setCardMenu] = useState<{ itemId: string; cardId: string; x: number; y: number; readOnly?: boolean } | null>(null);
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
  /** 오른쪽 영역: 타임라인, 메모, 또는 두 타임라인 비교 */
  const [view, setView] = useState<'timeline' | 'memo' | 'compare'>('timeline');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [compareTid, setCompareTid] = useState<string | null>(null);
  /** 비교하는 동안 보관함 접기 */
  const [poolHidden, setPoolHidden] = useState(true);
  const [renamingTimeline, setRenamingTimeline] = useState(false);
  // from = 우클릭 전에 보던 타임라인 ("이 타임라인과 비교" 의 왼쪽)
  const [tabMenu, setTabMenu] = useState<{ x: number; y: number; from: string } | null>(null);
  const [showDescription, setShowDescription] = useState(true);
  const [showTags, setShowTags] = useState(true);
  const [toast, showToast] = useToast();
  const [cardWidth, setCardWidth] = useStoredNumber('plotto.cardWidth', DEFAULT_CARD_WIDTH);
  useUndoShortcuts(s.undo, s.redo);

  const timeline = project.timelines.find((t) => t.id === activeTid) ?? project.timelines[0];
  const tabIndex = project.timelines.indexOf(timeline);
  const others = project.timelines.filter((t) => t.id !== timeline.id);
  const compareTimeline = others.find((t) => t.id === compareTid) ?? others[0];
  // 비교 상대가 사라지면(삭제·되돌리기) 타임라인 보기로
  const shown = view === 'compare' && !compareTimeline ? 'timeline' : view;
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

  const startCompare = (left = timeline.id, right = (project.timelines[tabIndex + 1] ?? project.timelines[tabIndex - 1])?.id) => {
    if (!right || right === left) return;
    setActiveTid(left);
    setCompareTid(right);
    setPoolHidden(true);
    setView('compare');
  };

  const selectTimeline = (tid: string) => {
    // 비교 중 오른쪽 타임라인을 왼쪽으로 고르면 서로 바꾼다
    if (shown === 'compare' && tid === compareTimeline?.id) setCompareTid(timeline.id);
    setActiveTid(tid);
    setView((v) => (v === 'memo' ? 'timeline' : v));
    setRenamingTimeline(false);
  };

  const switches = (
    <>
      <label className="switch push-right">
        태그
        <input type="checkbox" role="switch" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} />
      </label>
      <label className="switch">
        상세 설명
        <input type="checkbox" role="switch" checked={showDescription} onChange={(e) => setShowDescription(e.target.checked)} />
      </label>
    </>
  );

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
        <button type="button" className="primary" onClick={() => setExporting(true)} disabled={shown === 'memo'}>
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
        <div className="panes" data-pane={pane} data-pool-hidden={(shown === 'compare' && poolHidden) || undefined}>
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
            placeDisabled={shown !== 'timeline'}
            onHover={setHoverCardId}
          />
          <section className="timeline-col">
            <TimelineTabs
              timelines={project.timelines}
              activeId={shown === 'memo' ? null : timeline.id}
              memoOpen={shown === 'memo'}
              onMemo={() => setView('memo')}
              onSelect={selectTimeline}
              onRename={() => setRenamingTimeline(true)}
              onMenu={(tid, at) => {
                setTabMenu({ ...at, from: timeline.id });
                selectTimeline(tid);
              }}
              onMove={s.moveTimeline}
              onAdd={addTimeline}
            />
            {/* 보기를 바꾸면 스크롤은 맨 위부터 */}
            <div key={shown} className={cx('pane', shown === 'memo' ? 'memo-pane' : 'timeline-pane', shown === 'compare' && 'compare-pane')}>
              {shown === 'memo' ? (
                <MemoPane
                  notes={project.notes}
                  activeId={activeNoteId}
                  onSelect={setActiveNoteId}
                  onAdd={s.addNote}
                  onUpdate={s.updateNote}
                  onDelete={s.deleteNote}
                />
              ) : shown === 'compare' && compareTimeline ? (
                <>
                  <header className="pane-header compare-bar">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-pressed={!poolHidden}
                      aria-label="보관함 보기"
                      title={poolHidden ? '보관함 보기' : '보관함 접기'}
                      onClick={() => setPoolHidden((h) => !h)}
                    >
                      <Icon name="sidebar" />
                    </button>
                    {switches}
                    <button type="button" className="compare-btn" aria-pressed title="비교 닫기" onClick={() => setView('timeline')}>
                      비교
                    </button>
                  </header>
                  <div className="compare-cols">
                    {[timeline, compareTimeline].map((t, i) => (
                      <section key={i} className="compare-col">
                        <header className="pane-header">
                          {i === 0 ? (
                            <h2 className="tl-name">
                              <InlineEdit
                                value={t.name}
                                label="타임라인 이름"
                                editing={renamingTimeline}
                                onEditingChange={setRenamingTimeline}
                                onSave={(name) => s.renameTimeline(t.id, name)}
                              />
                            </h2>
                          ) : (
                            <select className="tl-name" aria-label="비교할 타임라인" value={t.id} onChange={(e) => setCompareTid(e.target.value)}>
                              {others.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </header>
                        <TimelineView
                          showDescription={showDescription}
                          showTags={showTags}
                          timeline={t}
                          cards={project.cards}
                          highlightCardId={hoverCardId}
                          gapIndex={null}
                          onHover={setHoverCardId}
                          onEdit={(cardId) => setEditing(cardId)}
                          onMenu={(itemId, cardId, at) => setCardMenu({ itemId, cardId, ...at, readOnly: true })}
                          marks={compareMarks(project, t, i === 0 ? compareTimeline : timeline)}
                          compareName={(i === 0 ? compareTimeline : timeline).name}
                        />
                      </section>
                    ))}
                  </div>
                </>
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
                    {switches}
                    {project.timelines.length > 1 && (
                      <button type="button" className="compare-btn" aria-pressed={false} title="다른 타임라인과 나란히 비교" onClick={() => startCompare()}>
                        비교
                      </button>
                    )}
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
            { label: '이 타임라인과 비교', disabled: tabMenu.from === timeline.id, onSelect: () => startCompare(tabMenu.from, timeline.id) },
            { label: '왼쪽으로 이동', disabled: tabIndex === 0, onSelect: () => s.moveTimeline(tabIndex, tabIndex - 1) },
            { label: '오른쪽으로 이동', disabled: tabIndex === project.timelines.length - 1, onSelect: () => s.moveTimeline(tabIndex, tabIndex + 1) },
            { label: '삭제', danger: true, separated: true, disabled: project.timelines.length < 2, onSelect: () => setDeletingTimeline(true) },
          ]}
        />
      )}

      {cardMenu && (
        <ContextMenu
          x={cardMenu.x}
          y={cardMenu.y}
          onClose={() => setCardMenu(null)}
          items={
            cardMenu.readOnly
              ? [{ label: '편집', onSelect: () => setEditing(cardMenu.cardId) }]
              : [
                  { label: '편집', onSelect: () => setEditing(cardMenu.cardId, cardMenu.itemId) },
                  {
                    label: '새 카드로 분리',
                    onSelect: () => {
                      const id = s.forkItem(timeline.id, cardMenu.itemId);
                      if (id) setEditing(id, cardMenu.itemId);
                    },
                  },
                  { label: '타임라인에서 빼기', onSelect: () => s.removeItem(timeline.id, cardMenu.itemId) },
                ]
          }
        />
      )}

      {poolMenu && (
        <ContextMenu
          x={poolMenu.x}
          y={poolMenu.y}
          onClose={() => setPoolMenu(null)}
          items={[
            { label: '편집', onSelect: () => setEditing(poolMenu.cardId) },
            { label: '타임라인에 추가', disabled: shown !== 'timeline', onSelect: () => place(poolMenu.cardId) },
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
