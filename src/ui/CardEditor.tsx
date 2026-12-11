import { useLayoutEffect, useRef, useState } from 'react';
import { TITLE_MAX, type CardUsage } from '../domain/project';
import type { Card } from '../domain/types';
import { ConfirmDialog, Modal } from './Modal';
import { RichTextEditor } from './RichTextEditor';
import { TagInput } from './TagInput';

type Props = {
  /** 없으면 새 카드 */
  card?: Card;
  initialKind?: Card['kind'];
  usage: CardUsage[];
  tagSuggestions: string[];
  onSave: (fields: Omit<Card, 'id'>) => void;
  /** 타임라인에서 열었을 때만: 그 자리만 새 카드로 */
  onSaveAsNew?: (fields: Omit<Card, 'id'>) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CardEditor({ card, initialKind, usage, tagSuggestions, onSave, onSaveAsNew, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [isChapter, setIsChapter] = useState((card ? card.kind : initialKind) === 'chapter');
  const [tags, setTags] = useState(card?.tags ?? []);
  const [confirming, setConfirming] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  // 제목 칸은 내용만큼 늘어난다
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [title, confirming]);

  const fields = (): Omit<Card, 'id'> => ({ title: title.trim(), description, kind: isChapter ? 'chapter' : undefined, tags: tags.length ? tags : undefined });
  const save = () => {
    if (title.trim()) onSave(fields());
  };

  const total = usage.reduce((n, u) => n + u.count, 0);
  // 2곳 이상에 놓였으면 저장이 모두에 퍼진다는 걸 알린다
  const shared = card && total > 1;

  if (confirming) return <CardDeleteDialog usage={usage} onCancel={() => setConfirming(false)} onConfirm={onDelete} />;

  return (
    <Modal
      title={card ? (isChapter ? '챕터 편집' : '카드 편집') : isChapter ? '새 챕터' : '새 카드'}
      onClose={onClose}
      headerExtra={
        <div className="segmented small push-right" role="group" aria-label="카드 종류">
          <button type="button" aria-pressed={!isChapter} onClick={() => setIsChapter(false)}>
            카드
          </button>
          <button type="button" aria-pressed={isChapter} onClick={() => setIsChapter(true)}>
            챕터
          </button>
        </div>
      }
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
          {shared && onSaveAsNew && (
            <button type="button" title="이 자리만 새 카드로 바꿉니다" onClick={() => onSaveAsNew(fields())} disabled={!title.trim()}>
              새 카드로 저장
            </button>
          )}
          <button type="button" className="primary" onClick={save} disabled={!title.trim()}>
            저장
          </button>
        </>
      }
    >
      {shared && (
        <p className="muted small shared-note" title={usage.map((u) => (u.count > 1 ? `${u.timelineName} ×${u.count}` : u.timelineName)).join(', ')}>
          {total}곳에 놓인 카드 · 저장하면 모두 바뀝니다
        </p>
      )}
      <textarea
        ref={titleRef}
        data-autofocus
        rows={1}
        className="title-input"
        aria-label="제목"
        value={title}
        maxLength={TITLE_MAX}
        onChange={(e) => setTitle(e.target.value.replace(/\s*\n\s*/g, ' '))} // 줄바꿈은 공백으로
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        placeholder={isChapter ? '챕터 제목 (예: 1막 — 발단)' : '제목'}
      />
      <TagInput value={tags} suggestions={tagSuggestions} onChange={setTags} />
      <RichTextEditor value={description} onChange={setDescription} label="상세 설명" placeholder="상세 설명" />
    </Modal>
  );
}

/** 카드 삭제 확인 (어디에 놓였는지 함께 보여 준다) */
export function CardDeleteDialog({ usage, onCancel, onConfirm }: { usage: CardUsage[]; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmDialog title="카드 삭제" onCancel={onCancel} onConfirm={onConfirm}>
      {usage.length === 0 ? (
        <p>이 카드를 삭제합니다.</p>
      ) : (
        <>
          <p>배치도 함께 지워집니다:</p>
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
