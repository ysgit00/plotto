import { useState } from 'react';
import { useStore } from '../store/useStore';
import { ConfirmDialog } from './Modal';

export function ProjectList() {
  const projects = useStore((s) => s.projects);
  const createProject = useStore((s) => s.createProject);
  const openProject = useStore((s) => s.openProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const [name, setName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const list = Object.values(projects).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createProject(name.trim());
    setName('');
  };

  return (
    <main className="project-list">
      <h1>Plotto</h1>
      <form className="row" onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="새 프로젝트 이름" />
        <button type="submit" className="primary">
          만들기
        </button>
      </form>

      {list.length === 0 ? (
        <p className="muted">프로젝트가 없습니다. 새로 만들어 보세요.</p>
      ) : (
        <ul>
          {list.map((p) => (
            <li key={p.id} className="row">
              <button type="button" className="link grow" onClick={() => openProject(p.id)}>
                {p.name}
              </button>
              <span className="muted small">
                카드 {Object.keys(p.cards).length} · 타임라인 {p.timelines.length}
              </span>
              <button type="button" className="icon-btn" aria-label="삭제" onClick={() => setDeletingId(p.id)}>
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}

      {deletingId && (
        <ConfirmDialog
          title="프로젝트 삭제"
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteProject(deletingId);
            setDeletingId(null);
          }}
        >
          <p>
            <strong>{projects[deletingId]?.name}</strong> 프로젝트와 모든 카드·타임라인을 삭제합니다.
          </p>
        </ConfirmDialog>
      )}
    </main>
  );
}
