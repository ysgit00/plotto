import { useId, useState } from 'react';
import { normalizeTag } from '../domain/tags';
import { Tag } from './Tag';

type Props = {
  value: string[];
  suggestions: string[];
  onChange: (tags: string[]) => void;
};

const MAX_SUGGESTIONS = 6;

/** Enter·쉼표로 추가, 빈 칸에서 Backspace 로 마지막 제거, ↑↓ 로 추천 선택 */
export function TagInput({ value, suggestions, onChange }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [hl, setHl] = useState(-1);
  const listId = useId();

  const query = normalizeTag(text).toLowerCase();
  const matches = open
    ? suggestions.filter((s) => !value.includes(s) && s.toLowerCase().includes(query)).slice(0, MAX_SUGGESTIONS)
    : [];

  const add = (raws: string[]) => {
    const next = [...value];
    for (const raw of raws) {
      const tag = normalizeTag(raw);
      if (tag && !next.includes(tag)) next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
  };
  const commit = (raw = text) => {
    add([raw]);
    setText('');
    setHl(-1);
  };

  return (
    <div className="tag-input">
      {value.map((t) => (
        <Tag key={t} name={t} onRemove={() => onChange(value.filter((x) => x !== t))} />
      ))}
      <input
        value={text}
        role="combobox"
        aria-label="태그"
        aria-expanded={matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={hl >= 0 ? `${listId}-${hl}` : undefined}
        placeholder={value.length ? '' : '태그 입력 후 Enter'}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          // 쉼표 앞부분은 바로 태그로 (붙여넣기 포함)
          const parts = e.target.value.split(',');
          const rest = parts.pop()!;
          if (parts.length) add(parts);
          setText(rest);
          setHl(-1);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!matches.length) return;
            e.preventDefault();
            // -1(입력 칸) → 0 … n-1 → -1 순환
            const n = matches.length + 1;
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setHl((h) => ((h + 1 + step + n) % n) - 1);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            commit(hl >= 0 ? matches[hl] : text);
          } else if (e.key === 'Escape' && matches.length) {
            e.preventDefault(); // 창 말고 추천만 닫기
            setOpen(false);
            setHl(-1);
          } else if (e.key === 'Backspace' && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          commit();
          setOpen(false);
        }}
      />
      {matches.length > 0 && (
        <ul id={listId} className="tag-suggest" role="listbox" aria-label="태그 추천">
          {matches.map((s, i) => (
            <li
              key={s}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === hl}
              onMouseDown={(e) => e.preventDefault()} // 입력 칸 포커스 유지
              onMouseEnter={() => setHl(i)}
              onClick={() => commit(s)}
            >
              #{s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
