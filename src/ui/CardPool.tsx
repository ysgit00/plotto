import { useDraggable } from '@dnd-kit/core';
import { useState } from 'react';
import { cardMatches } from '../domain/project';
import type { Card } from '../domain/types';
import { Tag } from './Tag';

export const POOL_PREFIX = 'pool:';

type Props = {
  cards: Card[];
  tags: string[];
  usage: Map<string, number>;
  onNew: () => void;
  onNewSection: () => void;
  onManageTags: () => void;
  onEdit: (cardId: string) => void;
  onAdd: (cardId: string) => void;
  onHover: (cardId: string | null) => void;
};

export function CardPool({ cards, tags, usage, onNew, onNewSection, onManageTags, onEdit, onAdd, onHover }: Props) {
  const [filter, setFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [unplacedOnly, setUnplacedOnly] = useState(false);
  // 필터 태그가 모든 카드에서 사라지면 자동 해제
  const active = filter && tags.includes(filter) ? filter : null;
  const shown = cards.filter(
    (c) =>
      (!active || c.tags?.includes(active)) &&
      (!unplacedOnly || !usage.get(c.id)) &&
      cardMatches(c, query),
  );
  const filtering = shown.length !== cards.length;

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
      {cards.length > 0 && (
        <div className="pool-filter row">
          <input
            type="search"
            className="grow"
            value={query}
            placeholder="검색 (제목·설명·#태그)"
            aria-label="카드 검색"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
          <label className="small muted nowrap" title="현재 타임라인에 없는 카드만">
            <input type="checkbox" checked={unplacedOnly} onChange={(e) => setUnplacedOnly(e.target.checked)} /> 미배치만
          </label>
        </div>
      )}
      {tags.length > 0 && (
        <div className="tag-filter" aria-label="태그로 거르기">
          {tags.map((t) => (
            <Tag key={t} name={t} active={t === active} onClick={() => setFilter(t === active ? null : t)} />
          ))}
          <button type="button" className="icon-btn small" aria-label="태그 관리" title="태그 관리" onClick={onManageTags}>
            ⚙
          </button>
        </div>
      )}
      {filtering && (
        <p className="small muted">
          {cards.length}개 중 {shown.length}개{' '}
          <button
            type="button"
            className="link small filter-reset"
            onClick={() => {
              setQuery('');
              setFilter(null);
              setUnplacedOnly(false);
            }}
          >
            필터 해제
          </button>
        </p>
      )}
      {cards.length === 0 ? (
        <p className="muted">카드가 없습니다.</p>
      ) : shown.length === 0 ? (
        <p className="muted">조건에 맞는 카드가 없습니다.</p>
      ) : (
        <ul className="card-list">
          {shown.map((c) => (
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
      <div className="card-main grow">
        <button type="button" className="link card-title" onClick={onEdit}>
          {card.title || '(제목 없음)'}
        </button>
        <CardTags tags={card.tags} />
      </div>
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

export function CardTags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return (
    <span className="card-tags">
      {tags.map((t) => (
        <Tag key={t} name={t} />
      ))}
    </span>
  );
}
