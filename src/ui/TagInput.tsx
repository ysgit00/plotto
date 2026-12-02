import { useId, useState } from 'react';
import { normalizeTag } from '../domain/tags';
import { Tag } from './Tag';

type Props = {
  value: string[];
  suggestions: string[];
  onChange: (tags: string[]) => void;
};

/** Enter·쉼표로 추가, 빈 입력에서 Backspace 로 마지막 태그 제거 */
export function TagInput({ value, suggestions, onChange }: Props) {
  const [text, setText] = useState('');
  const listId = useId();

  const add = (raws: string[]) => {
    const next = [...value];
    for (const raw of raws) {
      const tag = normalizeTag(raw);
      if (tag && !next.includes(tag)) next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
  };
  const commit = () => {
    add([text]);
    setText('');
  };

  return (
    <div className="tag-input">
      {value.map((t) => (
        <Tag key={t} name={t} onRemove={() => onChange(value.filter((x) => x !== t))} />
      ))}
      <input
        value={text}
        list={listId}
        placeholder={value.length ? '' : '태그 입력 후 Enter'}
        onChange={(e) => {
          // 쉼표가 들어오면(붙여넣기 포함) 앞부분은 바로 태그로 확정
          const parts = e.target.value.split(',');
          const rest = parts.pop()!;
          if (parts.length) add(parts);
          setText(rest);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Backspace' && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={commit}
      />
      <datalist id={listId}>
        {suggestions
          .filter((s) => !value.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  );
}
