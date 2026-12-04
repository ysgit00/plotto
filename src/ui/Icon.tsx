/** 16×16 선 아이콘. 색은 currentColor, 크기는 1em 기준. */
const PATHS = {
  back: 'M10 3l-5 5 5 5',
  undo: 'M5.5 3.5l-3 3 3 3M2.5 6.5h7a3.5 3.5 0 0 1 0 7h-3',
  redo: 'M10.5 3.5l3 3-3 3M13.5 6.5h-7a3.5 3.5 0 0 0 0 7h3',
  edit: 'M10.5 2.5l3 3L5.5 13.5h-3v-3zM8.5 4.5l3 3',
  trash: 'M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.7 9h6.6l.7-9M6.5 7v4M9.5 7v4',
  plus: 'M8 2.5v11M2.5 8h11',
  close: 'M3.5 3.5l9 9M12.5 3.5l-9 9',
  download: 'M8 2.5v8M4.5 7l3.5 3.5L11.5 7M2.5 13.5h11',
  settings: 'M2 4.5h12M2 11.5h12M10.5 2.5v4M5.5 9.5v4',
  search: 'M7 2.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M10.3 10.3l3.2 3.2',
  // 카드 표시: 키 큰 카드 2장(상세) / 납작한 카드 3장(제목만)
  detail: 'M2.5 2.5h11v4.5h-11zM2.5 9h11v4.5h-11z',
  compact: 'M2.5 2.5h11v2.5h-11zM2.5 6.75h11v2.5h-11zM2.5 11h11v2.5h-11z',
} as const;

export type IconName = keyof typeof PATHS | 'grip';

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      {name === 'grip' ? (
        <g fill="currentColor" stroke="none">
          {[4, 8, 12].map((y) => [6, 10].map((x) => <rect key={`${x}${y}`} x={x - 1} y={y - 1} width="2" height="2" />))}
        </g>
      ) : (
        <path d={PATHS[name]} />
      )}
    </svg>
  )
}
