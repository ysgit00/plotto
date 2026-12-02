import { useState } from 'react';
import type { CardUsage } from '../domain/project';
import type { Card } from '../domain/types';
import { ConfirmDialog, Modal } from './Modal';
import { RichTextEditor } from './RichTextEditor';

type Props = {
  /** 없으면 새 카드 */
  card?: Card;
  usage: CardUsage[];
  onSave: (fields: Pick<Card, 'title' | 'description'>) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CardEditor({ card, usage, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [confirming, setConfirming] = useState(false);

  const save = () => {
    if (!title.trim()) return;
    onSave({ title: title.trim(), description });
  };

  if (confirming) {
    const total = usage.reduce((n, u) => n + u.count, 0);
    return (
      <ConfirmDialog title="카드 삭제" onCancel={() => setConfirming(false)} onConfirm={onDelete}>
        {total === 0 ? (
          <p>이 카드를 삭제합니다.</p>
        ) : (
          <>
            <p>
              이 카드는 타임라인 <strong>{usage.length}개</strong>에 <strong>{total}번</strong> 배치되어 있습니다.
              삭제하면 모든 배치도 함께 제거됩니다.
            </p>
            <ul>
              {usage.map((u) => (
                <li key={u.timelineId}>
                  {u.timelineName} — {u.count}번
                </li>
              ))}
            </ul>
          </>
        )}
      </ConfirmDialog>
    );
  }

  return (
    <Modal
      title={card ? '카드 편집' : '새 카드'}
      onClose={onClose}
      footer={
        <>
          {card && (
            <button type="button" className="danger push-left" onClick={() => setConfirming(true)}>
              삭제
            </button>
          )}
          <button type="button" onClick={onClose}>
            취소
          </button>
          <button type="button" className="primary" onClick={save} disabled={!title.trim()}>
            저장
          </button>
        </>
      }
    >
      <label className="field">
        <span>제목</span>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="한 줄 요약" />
      </label>
      <div className="field">
        <span>상세 설명</span>
        <RichTextEditor value={description} onChange={setDescription} placeholder="자세한 내용 (Ctrl+B 굵게, Ctrl+I 이탤릭)" />
      </div>
    </Modal>
  );
}
