import { useState } from 'react';
import { Icon } from './Icon';

type Props = {
  value: string;
  onSave: (value: string) => void;
  /** 바깥에서 편집 모드를 켜고 싶을 때(예: 새 타임라인 생성 직후) */
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  className?: string;
  label: string;
  /** 비어 있을 때 보일 안내 (값을 비워 저장하는 것도 허용된다) */
  placeholder?: string;
  maxLength?: number;
};

/** 텍스트를 그 자리에서 고치는 입력. ✎ 또는 더블클릭으로 편집, Enter/포커스 이동=저장, Esc=취소 */
export function InlineEdit({ value, onSave, editing: editingProp, onEditingChange, className, label, placeholder, maxLength }: Props) {
  const [editingState, setEditingState] = useState(false);
  const editing = editingProp ?? editingState;
  const setEditing = (v: boolean) => (onEditingChange ? onEditingChange(v) : setEditingState(v));

  if (!editing && !value && placeholder !== undefined) {
    return (
      <button type="button" className={`link inline-edit-placeholder ${className ?? ''}`} onClick={() => setEditing(true)}>
        {placeholder}
      </button>
    );
  }

  if (!editing) {
    return (
      <span className={`inline-edit ${className ?? ''}`} onDoubleClick={() => setEditing(true)}>
        <span className="inline-edit-text">{value}</span>
        <button type="button" className="icon-btn" aria-label={`${label} 변경`} title={`${label} 변경`} onClick={() => setEditing(true)}>
          <Icon name="edit" />
        </button>
      </span>
    );
  }

  const commit = (input: HTMLInputElement) => {
    const next = input.value.trim();
    if ((next || placeholder !== undefined) && next !== value) onSave(next);
    setEditing(false);
  };

  return (
    <input
      className={`inline-edit-input ${className ?? ''}`}
      aria-label={label}
      defaultValue={value}
      placeholder={placeholder}
      maxLength={maxLength}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => commit(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          e.preventDefault();
          setEditing(false);
        }
      }}
    />
  );
}
