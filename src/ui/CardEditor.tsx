import { useState } from 'react';
import type { CardUsage } from '../domain/project';
import type { Card } from '../domain/types';
import { ConfirmDialog, Modal } from './Modal';
import { RichTextEditor } from './RichTextEditor';
import { TagInput } from './TagInput';

type Props = {
  /** 없으면 새 카드 */
  card?: Card;
  /** 새 카드일 때 기본 종류 */
  initialKind?: Card['kind'];
  usage: CardUsage[];
  /** 프로젝트의 기존 태그 (자동완성) */
  tagSuggestions: string[];
  onSave: (fields: Omit<Card, 'id'>) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CardEditor({ card, initialKind, usage, tagSuggestions, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [isSection, setIsSection] = useState((card ? card.kind : initialKind) === 'section');
  const [tags, setTags] = useState(card?.tags ?? []);
  const [confirming, setConfirming] = useState(false);

  const save = () => {
    if (!title.trim()) return;
    onSave({ title: title.trim(), description, kind: isSection ? 'section' : undefined, tags: tags.length ? tags : undefined });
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
      title={card ? (isSection ? '섹션 편집' : '카드 편집') : isSection ? '새 섹션' : '새 카드'}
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
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={isSection ? '예: 1막 — 발단' : '한 줄 요약'}
        />
      </label>
      <label className="small muted">
        <input type="checkbox" checked={isSection} onChange={(e) => setIsSection(e.target.checked)} /> 섹션 카드
        (타임라인을 나누는 구분 헤더, 번호 없음)
      </label>
      <div className="field">
        <span>태그</span>
        <TagInput value={tags} suggestions={tagSuggestions} onChange={setTags} />
      </div>
      <div className="field">
        <span>상세 설명</span>
        <RichTextEditor value={description} onChange={setDescription} placeholder="자세한 내용 (Ctrl+B 굵게, Ctrl+I 이탤릭)" />
      </div>
    </Modal>
  );
}
