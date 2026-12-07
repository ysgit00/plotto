import { useState } from 'react';
import { SUMMARY_MAX } from '../domain/project';
import { Modal } from './Modal';

type Props = {
  onCreate: (name: string, summary: string) => void;
  onClose: () => void;
};

export function NewProjectDialog({ onCreate, onClose }: Props) {
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) onCreate(name.trim(), summary);
  };

  return (
    <Modal
      title="새 프로젝트"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            취소
          </button>
          <button type="submit" form="new-project" className="primary" disabled={!name.trim()}>
            만들기
          </button>
        </>
      }
    >
      <form id="new-project" className="modal-form" onSubmit={submit}>
        <input data-autofocus className="title-input" aria-label="프로젝트 이름" value={name} onChange={(e) => setName(e.target.value)} placeholder="프로젝트 이름" />
        <input aria-label="한 줄 설명" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={SUMMARY_MAX} placeholder="한 줄 설명 (선택)" />
      </form>
    </Modal>
  );
}
