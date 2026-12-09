import { useState } from 'react';
import { normalizeTag, TAG_MAX } from '../domain/tags';
import { useToast } from './hooks';
import { InlineEdit } from './InlineEdit';
import { Modal } from './Modal';
import { Tag } from './Tag';
import { Icon } from './Icon';

type Props = {
  tags: string[];
  counts: Map<string, number>;
  onRename: (from: string, to: string) => void;
  onDelete: (tag: string) => void;
  onClose: () => void;
};

export function TagManager({ tags, counts, onRename, onDelete, onClose }: Props) {
  const [deleting, setDeleting] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [notice, showNotice] = useToast();

  // 이미 있는 이름이면 합쳐진다: 그때만 알림
  const rename = (from: string, to: string) => {
    const name = normalizeTag(to);
    if (name !== from && tags.includes(name)) showNotice(`#${from} 을(를) #${name} 에 합쳤습니다.`);
    onRename(from, to);
  };

  return (
    <Modal title="태그 관리" onClose={onClose}>
      {tags.length === 0 ? (
        <p className="muted">태그가 없습니다. 카드 편집에서 추가하세요.</p>
      ) : (
        <>
          {notice && <p className="notice small">{notice}</p>}
          <ul className="tag-manager">
            {tags.map((t) => (
              <li
                key={t}
                className="row"
                // 줄 아무 데나 누르면 이름 고치기 (버튼·입력 칸은 제 동작)
                onClick={(e) => deleting !== t && !(e.target as Element).closest('button, input') && setRenaming(t)}
              >
                {deleting === t ? (
                  <>
                    <span className="grow">
                      <Tag name={t} /> 을(를) 카드 {counts.get(t)}개에서 뺍니다.
                    </span>
                    <button type="button" onClick={() => setDeleting(null)}>
                      취소
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        onDelete(t);
                        setDeleting(null);
                      }}
                    >
                      삭제
                    </button>
                  </>
                ) : (
                  <>
                    <span className="tag-hash">#</span>
                    <InlineEdit
                      className="grow"
                      value={t}
                      label="태그 이름"
                      maxLength={TAG_MAX}
                      editing={renaming === t}
                      onEditingChange={(v) => setRenaming(v ? t : null)}
                      onSave={(to) => rename(t, to)}
                    />
                    <span className="count-badge">{counts.get(t)}</span>
                    <button type="button" className="icon-btn" aria-label={`${t} 태그 삭제`} onClick={() => setDeleting(t)}>
                      <Icon name="trash" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
