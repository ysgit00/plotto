import { tagHue } from '../domain/tags';

type Props = {
  name: string;
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
};

export function Tag({ name, active, onClick, onRemove }: Props) {
  const style = { '--h': tagHue(name) } as React.CSSProperties;
  const cls = `chip${active ? ' is-active' : ''}`;
  const body = (
    <>
      #{name}
      {onRemove && (
        <button type="button" className="chip-x" aria-label={`${name} 태그 제거`} onClick={onRemove}>
          ×
        </button>
      )}
    </>
  );
  return onClick ? (
    <button type="button" className={cls} style={style} onClick={onClick} aria-pressed={active}>
      {body}
    </button>
  ) : (
    <span className={cls} style={style}>
      {body}
    </span>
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
