import { useState } from 'react';
import { tagHue } from '../domain/tags';
import { InlineEdit } from './InlineEdit';
import { Modal } from './Modal';
import { Tag } from './Tag';

type Props = {
  tags: string[];
  counts: Map<string, number>;
  onRename: (from: string, to: string) => void;
  onDelete: (tag: string) => void;
  onClose: () => void;
};

export function TagManager({ tags, counts, onRename, onDelete, onClose }: Props) {
  const [deleting, setDeleting] = useState<string | null>(null);

  return (
    <Modal title="태그 관리" onClose={onClose}>
      {tags.length === 0 ? (
        <p className="muted">태그가 없습니다. 카드 편집에서 추가하세요.</p>
      ) : (
        <>
          <p className="small muted">이름을 바꾸면 모든 카드에 반영됩니다. 이미 있는 이름으로 바꾸면 하나로 합쳐집니다.</p>
          <ul className="tag-manager">
            {tags.map((t) => (
              <li key={t} className="row">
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
                    <span className="chip-dot" style={{ '--h': tagHue(t) } as React.CSSProperties} />
                    <InlineEdit className="grow" value={t} label="태그 이름" onSave={(to) => onRename(t, to)} />
                    <span className="muted small">카드 {counts.get(t)}</span>
                    <button type="button" className="icon-btn" aria-label={`${t} 태그 삭제`} onClick={() => setDeleting(t)}>
                      🗑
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
