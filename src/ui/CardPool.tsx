import { useDraggable } from '@dnd-kit/core';
import type { Card } from '../domain/types';

export const POOL_PREFIX = 'pool:';

type Props = {
  cards: Card[];
  usage: Map<string, number>;
  onNew: () => void;
  onNewSection: () => void;
  onEdit: (cardId: string) => void;
  onAdd: (cardId: string) => void;
  onHover: (cardId: string | null) => void;
};

export function CardPool({ cards, usage, onNew, onNewSection, onEdit, onAdd, onHover }: Props) {
  return (
    <section className="pane pool">
      <header className="pane-header">
        <h2 className="grow">카드 보관함</h2>
        <button type="button" onClick={onNewSection} title="타임라인을 나누는 구분 헤더">
          + 섹션
        </button>
        <button type="button" className="primary" onClick={onNew}>
          + 새 카드
        </button>
      </header>
      {cards.length === 0 ? (
        <p className="muted">카드가 없습니다.</p>
      ) : (
        <ul className="card-list">
          {cards.map((c) => (
            <PoolCard
              key={c.id}
              card={c}
              count={usage.get(c.id) ?? 0}
              onEdit={() => onEdit(c.id)}
              onAdd={() => onAdd(c.id)}
              onHover={onHover}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

type PoolCardProps = {
  card: Card;
  count: number;
  onEdit: () => void;
  onAdd: () => void;
  onHover: (cardId: string | null) => void;
};

function PoolCard({ card, count, onEdit, onAdd, onHover }: PoolCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: POOL_PREFIX + card.id,
    data: { cardId: card.id },
  });

  return (
    <li
      ref={setNodeRef}
      className={['card', card.kind === 'section' && 'is-section', isDragging && 'is-dragging'].filter(Boolean).join(' ')}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
    >
      <span className="handle" {...listeners} {...attributes} aria-label="끌어서 배치">
        ⠿
      </span>
      {card.kind === 'section' && <span className="tag">섹션</span>}
      <button type="button" className="link grow card-title" onClick={onEdit}>
        {card.title || '(제목 없음)'}
      </button>
      {count > 0 ? (
        <span className="badge" title="현재 타임라인에 배치된 횟수">
          ×{count}
        </span>
      ) : (
        <span className="badge muted" title="현재 타임라인에 없음">
          미배치
        </span>
      )}
      <button type="button" className="icon-btn" aria-label="타임라인 끝에 추가" onClick={onAdd}>
        ＋
      </button>
    </li>
  );
}
