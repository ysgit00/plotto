import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import type { Note } from '../domain/types';
import { ContextMenu } from './ContextMenu';
import { Icon } from './Icon';
import { InlineEdit } from './InlineEdit';
import { menuPoint } from './menuPoint';
import { ConfirmDialog } from './Modal';
import { RichTextEditor } from './RichTextEditor';

type Props = {
  notes: Note[];
  /** 없거나 지워졌으면 첫 메모 */
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: (name: string) => string | undefined;
  onUpdate: (id: string, patch: Partial<Omit<Note, 'id'>>, mergeKey?: string) => void;
  onDelete: (id: string) => void;
};

/** 메모 제목 줄(하나뿐이면 ＋ 만) + 편집기 */
export function MemoPane({ notes, activeId, onSelect, onAdd, onUpdate, onDelete }: Props) {
  const note = notes.find((n) => n.id === activeId) ?? notes[0];
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const select = (id: string) => {
    onSelect(id);
    setRenaming(false);
  };

  const add = () => {
    const id = onAdd(`메모 ${notes.length + 1}`);
    if (!id) return;
    onSelect(id);
    setRenaming(true);
  };

  return (
    <div className="memo">
      <nav className="note-tabs" aria-label="메모 목록">
        {notes.length > 1 &&
          notes.map((n) =>
            renaming && n === note ? (
              <InlineEdit key={n.id} value={n.name} label="메모 이름" editing onEditingChange={setRenaming} onSave={(name) => onUpdate(n.id, { name })} />
            ) : (
              <button
                key={n.id}
                type="button"
                className="tab"
                aria-pressed={n === note}
                onClick={() => select(n.id)}
                onDoubleClick={() => setRenaming(true)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  select(n.id);
                  setMenu(menuPoint(e));
                }}
              >
                {n.name}
              </button>
            ),
          )}
        <button type="button" className="icon-btn" aria-label="메모 추가" title="메모 추가" onClick={add}>
          <Icon name="plus" />
        </button>
      </nav>

      <NoteEditor key={note.id} content={note.content} onChange={(content, mergeKey) => onUpdate(note.id, { content }, mergeKey)} />

      {menu && (
        <ContextMenu
          {...menu}
          onClose={() => setMenu(null)}
          items={[
            { label: '이름 변경', onSelect: () => setRenaming(true) },
            // 빈 메모는 묻지 않고 지운다
            { label: '삭제', danger: true, separated: true, onSelect: () => (note.content ? setDeleting(true) : onDelete(note.id)) },
          ]}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="메모 삭제"
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            onDelete(note.id);
            setDeleting(false);
          }}
        >
          <p>
            <strong>{note.name}</strong> 을(를) 삭제합니다.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

type EditorProps = {
  content: string;
  /** mergeKey: 포커스를 받을 때마다 새로. 한 번 편집하는 동안의 변경은 되돌리기 한 칸 */
  onChange: (content: string, mergeKey: string) => void;
};

function NoteEditor({ content, onChange }: EditorProps) {
  const session = useRef('');
  // 편집기는 처음 값만 읽으므로, 되돌리기처럼 바깥에서 바뀌면 다시 띄운다
  const emitted = useRef(content);
  const [revision, setRevision] = useState(0);
  useLayoutEffect(() => {
    if (content === emitted.current) return;
    emitted.current = content;
    setRevision((r) => r + 1);
  }, [content]);

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) session.current = crypto.randomUUID();
  };

  return (
    <div onFocus={onFocus}>
      <RichTextEditor
        key={revision}
        className="fill"
        value={content}
        headings
        label="메모"
        onChange={(md) => {
          emitted.current = md;
          onChange(md, session.current);
        }}
      />
    </div>
  );
}
