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
import { cardUsage, countByCard } from '../domain/project';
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

export function ProjectView({ project }: { project: Project }) {
  const s = useStore();
  const [activeTid, setActiveTid] = useState(project.timelines[0]?.id ?? '');
  const [editing, setEditing] = useState<string | 'new' | 'new-section' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [managingTags, setManagingTags] = useState(false);
  const [deletingTimeline, setDeletingTimeline] = useState(false);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>('timeline');
  const [renamingTimeline, setRenamingTimeline] = useState(false);
  const [showDescription, setShowDescription] = useState(true);
  const [toast, showToast] = useToast();
  const [cardWidth, setCardWidth] = useStoredNumber('plotto.cardWidth', 720);
  useUndoShortcuts(s.undo, s.redo);

  const timeline = project.timelines.find((t) => t.id === activeTid) ?? project.timelines[0];
  const counts = timeline ? countByCard(timeline) : new Map<string, number>();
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
    if (!timeline) return;
    const existing = timeline.items.findIndex((i) => i.cardId === cardId);
    s.placeCard(timeline.id, cardId, index);
    if (existing !== -1 && project.cards[cardId]?.kind !== 'section') showToast(`이미 ${existing + 1}번째 위치에 있는 카드입니다. 중복 배치했습니다.`);
  };

  const onDragStart = (e: DragStartEvent) => setDraggingCardId((e.active.data.current?.cardId as string) ?? null);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggingCardId(null);
    if (!over || !timeline) return;
    const overIndex = over.id === TIMELINE_DROP_ID ? undefined : timeline.items.findIndex((i) => i.id === over.id);

    if (String(active.id).startsWith(POOL_PREFIX)) {
      place(active.data.current?.cardId as string, overIndex === -1 ? undefined : overIndex);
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

  const editingCard = editing && !editing.startsWith('new') ? project.cards[editing] : undefined;
  const draggingCard = draggingCardId ? project.cards[draggingCardId] : undefined;

  return (
    <div className="project">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="프로젝트 목록" onClick={() => s.openProject(null)}>
          <Icon name="back" />
        </button>
        <h1 className="grow">
          <InlineEdit value={project.name} label="프로젝트 이름" onSave={s.renameProject} />
        </h1>
        <button type="button" className="icon-btn" aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" onClick={s.undo} disabled={!s.past.length}>
          <Icon name="undo" />
        </button>
        <button type="button" className="icon-btn" aria-label="다시 실행" title="다시 실행 (Ctrl+Shift+Z)" onClick={s.redo} disabled={!s.future.length}>
          <Icon name="redo" />
        </button>
        <button type="button" onClick={() => downloadProject(project)} title="프로젝트 백업 파일(.json) 내려받기">
          백업
        </button>
        <button type="button" className="primary" onClick={() => setExporting(true)} disabled={!timeline}>
          출력
        </button>
      </header>

      <nav className="pane-switch">
        <button type="button" className={pane === 'pool' ? 'is-active' : ''} onClick={() => setPane('pool')}>
          보관함 ({cards.length})
        </button>
        <button type="button" className={pane === 'timeline' ? 'is-active' : ''} onClick={() => setPane('timeline')}>
          타임라인 ({timeline?.items.length ?? 0})
        </button>
      </nav>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="panes" data-pane={pane}>
          <CardPool
            cards={cards}
            tags={tags}
            usage={counts}
            onNew={() => setEditing('new')}
            onNewSection={() => setEditing('new-section')}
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
                  className={t.id === timeline?.id ? 'tab is-active' : 'tab'}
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
              {timeline && (
                <div className="tl-frame">
                  <WidthHandle width={cardWidth} min={360} max={1400} onChange={setCardWidth} />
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
                    <label className="small muted nowrap push-right">
                      <input
                        type="checkbox"
                        checked={showDescription}
                        onChange={(e) => setShowDescription(e.target.checked)}
                      />{' '}
                      상세 설명
                    </label>
                  </header>
                  <TimelineView
                    showDescription={showDescription}
                    timeline={timeline}
                    cards={project.cards}
                    counts={counts}
                    highlightCardId={hoverCardId}
                    onHover={setHoverCardId}
                    onEdit={setEditing}
                    onRemove={(itemId) => s.removeItem(timeline.id, itemId)}
                  />
                </div>
              )}
            </div>
          </section>
        </div>
        <DragOverlay>{draggingCard && <div className="card overlay">{draggingCard.title}</div>}</DragOverlay>
      </DndContext>

      {toast && <div className="toast">{toast}</div>}

      {editing && (
        <CardEditor
          key={editing}
          card={editingCard}
          initialKind={editing === 'new-section' ? 'section' : undefined}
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

      {exporting && timeline && (
        <ExportView project={project} timelineId={timeline.id} onClose={() => setExporting(false)} />
      )}

      {deletingTimeline && timeline && (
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
