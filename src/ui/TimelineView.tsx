import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, Timeline, TimelineItem } from '../domain/types';
import { Markdown } from './Markdown';
import { CardTags } from './Tag';
import { Icon } from './Icon';
import { dragProps } from './dragProps';

export const TIMELINE_DROP_ID = 'timeline';
const GAP = 20;

type Props = {
  timeline: Timeline;
  showDescription: boolean;
  cards: Record<string, Card>;
  counts: Map<string, number>;
  highlightCardId: string | null;
  /** 보관함 카드를 끌고 있을 때 들어갈 자리. 이 위치부터 아래 카드가 살짝 내려간다 */
  gapIndex: number | null;
  onHover: (cardId: string | null) => void;
  onEdit: (cardId: string) => void;
  onRemove: (itemId: string) => void;
};

export function TimelineView({ timeline, showDescription, cards, counts, highlightCardId, gapIndex, onHover, onEdit, onRemove }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_DROP_ID });
  return (
    <SortableContext items={timeline.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
      <ol ref={setNodeRef} className={`timeline ${isOver ? 'is-over' : ''}`}>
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
              count={counts.get(card.id) ?? 0}
              highlighted={highlightCardId === card.id}
              gap={gapIndex === null ? null : i >= gapIndex}
              onHover={onHover}
              onEdit={() => onEdit(card.id)}
              onRemove={() => onRemove(item.id)}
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
  count: number;
  highlighted: boolean;
  gap: boolean | null;
  onHover: (cardId: string | null) => void;
  onEdit: () => void;
  onRemove: () => void;
};

function TimelineCard({ item, card, showDescription, count, highlighted, gap, onHover, onEdit, onRemove }: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { cardId: card.id },
  });

  const isSection = card.kind === 'section';
  const classes = ['card', isSection && 'is-section', !isSection && count > 1 && 'is-dup', isDragging && 'is-dragging', highlighted && 'is-highlighted'].filter(Boolean).join(' ');

  return (
    <li
      ref={setNodeRef}
      className={classes}
      style={{
        transform: gap === null ? CSS.Transform.toString(transform) : gap ? `translateY(${GAP}px)` : undefined,
        transition: gap === null ? transition : 'transform 150ms ease',
      }}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
      {...dragProps(listeners, attributes)}
    >
      <span className="grip" aria-hidden="true">
        <Icon name="grip" />
      </span>
      <div className="row">
        <div className="card-main grow">
          <button type="button" className="link card-title" onClick={onEdit}>
            {card.title || '(제목 없음)'}
          </button>
          <CardTags tags={card.tags} />
        </div>
        <button type="button" className="icon-btn" aria-label="편집" onClick={onEdit}>
          <Icon name="edit" />
        </button>
        <button type="button" className="icon-btn" aria-label="타임라인에서 빼기" onClick={onRemove}>
          <Icon name="close" />
        </button>
      </div>
      {showDescription && card.description && <Markdown source={card.description} />}
    </li>
  );
}
