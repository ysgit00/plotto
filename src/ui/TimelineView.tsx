import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Card, Timeline, TimelineItem } from '../domain/types';
import { CardTags } from './CardPool';
import { Markdown } from './Markdown';

export const TIMELINE_DROP_ID = 'timeline';

type Props = {
  timeline: Timeline;
  showDescription: boolean;
  cards: Record<string, Card>;
  counts: Map<string, number>;
  highlightCardId: string | null;
  onHover: (cardId: string | null) => void;
  onEdit: (cardId: string) => void;
  onRemove: (itemId: string) => void;
};

export function TimelineView({ timeline, showDescription, cards, counts, highlightCardId, onHover, onEdit, onRemove }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_DROP_ID });
  // 섹션은 번호 없이 건너뛴다 (출력과 동일)
  const numbers: (number | null)[] = [];
  let n = 0;
  for (const i of timeline.items) numbers.push(cards[i.cardId]?.kind === 'section' ? null : ++n);

  return (
    <SortableContext items={timeline.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
      <ol ref={setNodeRef} className={`timeline ${isOver ? 'is-over' : ''}`}>
        {timeline.items.length === 0 && (
          <li className="muted empty">보관함에서 카드를 끌어오거나 ＋ 를 누르세요.</li>
        )}
        {timeline.items.map((item, idx) => {
          const card = cards[item.cardId];
          if (!card) return null;
          return (
            <TimelineCard
              key={item.id}
              item={item}
              card={card}
              number={numbers[idx]}
              showDescription={showDescription}
              count={counts.get(card.id) ?? 0}
              highlighted={highlightCardId === card.id}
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
  /** 섹션이면 null */
  number: number | null;
  showDescription: boolean;
  count: number;
  highlighted: boolean;
  onHover: (cardId: string | null) => void;
  onEdit: () => void;
  onRemove: () => void;
};

function TimelineCard({ item, card, number, showDescription, count, highlighted, onHover, onEdit, onRemove }: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { cardId: card.id },
  });

  const classes = ['card', number === null && 'is-section', isDragging && 'is-dragging', highlighted && 'is-highlighted'].filter(Boolean).join(' ');

  return (
    <li
      ref={setNodeRef}
      className={classes}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
    >
      <div className="row">
        <span className="handle" {...listeners} {...attributes} aria-label="끌어서 순서 변경">
          ⠿
        </span>
        {number !== null && <span className="num">{number}.</span>}
        <button type="button" className="link grow card-title" onClick={onEdit}>
          {card.title || '(제목 없음)'}
        </button>
        <CardTags tags={card.tags} />
        {number !== null && count > 1 && (
          <span className="badge dup" title={`이 타임라인에 ${count}번 배치됨`}>
            ×{count}
          </span>
        )}
        <button type="button" className="icon-btn" aria-label="편집" onClick={onEdit}>
          ✎
        </button>
        <button type="button" className="icon-btn" aria-label="타임라인에서 빼기" onClick={onRemove}>
          ✕
        </button>
      </div>
      {showDescription && card.description && <Markdown source={card.description} />}
    </li>
  );
}
