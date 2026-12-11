import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, Timeline, TimelineItem } from '../domain/types';
import { Markdown } from './Markdown';
import { cx } from './cx';
import { CardTags } from './Tag';
import { Icon } from './Icon';
import { dragProps, isTouchContextMenu } from './dragProps';
import { menuPoint } from './menuPoint';

export const TIMELINE_DROP_ID = 'timeline';
const GAP = 20;

type Props = {
  timeline: Timeline;
  showDescription: boolean;
  showTags: boolean;
  cards: Record<string, Card>;
  highlightCardId: string | null;
  /** 보관함 카드가 들어갈 자리 (여기부터 아래 카드가 내려간다) */
  gapIndex: number | null;
  onHover: (cardId: string | null) => void;
  onEdit: (cardId: string, itemId: string) => void;
  onRemove: (itemId: string) => void;
  onMenu: (itemId: string, cardId: string, at: { x: number; y: number }) => void;
};

export function TimelineView({ timeline, showDescription, showTags, cards, highlightCardId, gapIndex, onHover, onEdit, onRemove, onMenu }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_DROP_ID });
  return (
    <SortableContext items={timeline.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
      <ol ref={setNodeRef} className={cx('timeline', isOver && 'is-over')}>
        {timeline.items.length === 0 && (
          <li className="muted empty">보관함에서 카드를 끌어오거나 ＋ 를 누르세요.</li>
        )}
        {timeline.items.map((item, i) => {
          const card = cards[item.cardId];
          if (!card) return null;
          return (
            <TimelineCard
              key={item.id}
              item={item}
              card={card}
              showDescription={showDescription}
              showTags={showTags}
              highlighted={highlightCardId === card.id}
              gap={gapIndex === null ? null : i >= gapIndex}
              onHover={onHover}
              onEdit={() => onEdit(card.id, item.id)}
              onRemove={() => onRemove(item.id)}
              onMenu={(at) => onMenu(item.id, card.id, at)}
            />
          );
        })}
      </ol>
    </SortableContext>
  );
}

type CardProps = {
  item: TimelineItem;
  card: Card;
  showDescription: boolean;
  showTags: boolean;
  highlighted: boolean;
  gap: boolean | null;
  onHover: (cardId: string | null) => void;
  onEdit: () => void;
  onRemove: () => void;
  onMenu: (at: { x: number; y: number }) => void;
};

function TimelineCard({ item, card, showDescription, showTags, highlighted, gap, onHover, onEdit, onRemove, onMenu }: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { cardId: card.id },
  });

  return (
    <li
      ref={setNodeRef}
      className={cx('card', card.kind === 'chapter' && 'is-chapter', isDragging && 'is-dragging', highlighted && 'is-highlighted')}
      style={{
        transform: gap === null ? CSS.Transform.toString(transform) : gap ? `translateY(${GAP}px)` : undefined,
        transition: gap === null ? transition : 'transform 150ms ease',
      }}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
      {...dragProps(listeners, attributes, onEdit)}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!isTouchContextMenu(e)) onMenu(menuPoint(e));
      }}
    >
      <span className="grip" aria-hidden="true">
        <Icon name="grip" />
      </span>
      <div className="row">
        <div className="card-main grow">
          <button type="button" className="link card-title" onClick={onEdit}>
            {card.title || '(제목 없음)'}
          </button>
          {showTags && <CardTags tags={card.tags} />}
        </div>
        <button type="button" className="icon-btn" aria-label="타임라인에서 빼기" onClick={onRemove}>
          <Icon name="close" />
        </button>
      </div>
      {showDescription && card.description && <Markdown source={card.description} />}
    </li>
  );
}
