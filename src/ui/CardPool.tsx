import { useDraggable } from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { toPlainText } from '../domain/markdown';
import { cardMatches } from '../domain/project';
import type { Card } from '../domain/types';
import { CardTags, Tag } from './Tag';
import { Icon } from './Icon';
import { dragProps } from './dragProps';

export const POOL_PREFIX = 'pool:';

type Props = {
  cards: Card[];
  tags: string[];
  usage: Map<string, number>;
  onNew: () => void;
  onNewChapter: () => void;
  onManageTags: () => void;
  onEdit: (cardId: string) => void;
  onAdd: (cardId: string) => void;
  onHover: (cardId: string | null) => void;
};

export function CardPool({ cards, tags, usage, onNew, onNewChapter, onManageTags, onEdit, onAdd, onHover }: Props) {
  const [filter, setFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [unplacedOnly, setUnplacedOnly] = useState(false);
  // 필터 태그가 사라지면 자동 해제
  const active = filter && tags.includes(filter) ? filter : null;
  // 범위(전체/미배치) 안에서 검색·태그로 거르기
  const scope = unplacedOnly ? cards.filter((c) => !usage.get(c.id)) : cards;
  const shown = scope.filter((c) => (!active || c.tags?.includes(active)) && cardMatches(c, query));
  const filtering = shown.length !== scope.length;

  // 범위·검색·태그가 바뀌면 맨 위부터 (목록 길이에 따라 스크롤이 제멋대로 튀지 않게)
  const paneRef = useRef<HTMLElement>(null);
  useEffect(() => {
    paneRef.current?.scrollTo({ top: 0 });
  }, [unplacedOnly, query, active]);

  return (
    <section ref={paneRef} className="pane pool" aria-label="카드 보관함">
      <header className="pane-header">
        <button type="button" className="grow" onClick={onNewChapter}>
          + 챕터
        </button>
        <button type="button" className="primary grow" onClick={onNew}>
          + 새 카드
        </button>
      </header>
      {cards.length > 0 && (
        <label className="search pool-filter">
          <Icon name="search" />
          <input
            type="search"
            value={query}
            placeholder="검색 (제목·설명·#태그)"
            aria-label="카드 검색"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
        </label>
      )}
      {tags.length > 0 && (
        <div className="tag-filter" aria-label="태그로 거르기">
          <div className="tag-list">
            {tags.map((t) => (
              <Tag key={t} name={t} active={t === active} onClick={() => setFilter(t === active ? null : t)} />
            ))}
          </div>
          {/* 늘 자리를 지켜 줄바꿈이 흔들리지 않게. 거를 때만 켜진다 */}
          <button
            type="button"
            className="icon-btn small"
            aria-label="필터 해제"
            title="필터 해제"
            disabled={!filtering}
            onClick={() => {
              setQuery('');
              setFilter(null);
            }}
          >
            <Icon name="filterOff" />
          </button>
          <button type="button" className="icon-btn small" aria-label="태그 관리" title="태그 관리" onClick={onManageTags}>
            <Icon name="settings" />
          </button>
        </div>
      )}
      {cards.length > 0 && (
        <div className="pool-scope" role="group" aria-label="보관함 범위">
          <button type="button" className={unplacedOnly ? 'tab' : 'tab is-active'} aria-pressed={!unplacedOnly} onClick={() => setUnplacedOnly(false)}>
            전체
          </button>
          <button
            type="button"
            className={unplacedOnly ? 'tab is-active' : 'tab'}
            aria-pressed={unplacedOnly}
            onClick={() => setUnplacedOnly(true)}
          >
            미배치
          </button>
        </div>
      )}
      {cards.length === 0 ? (
        <p className="muted">카드가 없습니다.</p>
      ) : scope.length === 0 ? (
        <p className="muted">모든 카드가 타임라인에 있습니다.</p>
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
  // 설명 미리보기: 서식·인용 기호 없이 한 줄로 (챕터는 없음)
  const preview = card.kind === 'chapter' ? '' : toPlainText(card.description).replace(/^│ /gm, '').replace(/\s*\n\s*/g, ' ').trim();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: POOL_PREFIX + card.id,
    data: { cardId: card.id },
  });

  return (
    <li
      ref={setNodeRef}
      className={['card', card.kind === 'chapter' && 'is-chapter', isDragging && 'is-dragging'].filter(Boolean).join(' ')}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
      {...dragProps(listeners, attributes, onEdit)}
    >
      <span className="grip" aria-hidden="true">
        <Icon name="grip" />
      </span>
      <div className="card-main grow">
        <button type="button" className="link card-title" onClick={onEdit}>
          {card.title || '(제목 없음)'}
        </button>
        <CardTags tags={card.tags} />
        {preview && <p className="card-preview">{preview}</p>}
      </div>
      {count > 0 && (
        <span className="count" title="배치 횟수">
          ×{count}
        </span>
      )}
      <button type="button" className="icon-btn" aria-label="타임라인 끝에 추가" onClick={onAdd}>
        <Icon name="plus" />
      </button>
    </li>
  );
}
