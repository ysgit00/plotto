import { useRef, useState } from 'react';
import { BackupError, importProjectFile } from '../domain/backup';
import { useStore } from '../store/useStore';
import { downloadProject } from './download';
import { ConfirmDialog } from './Modal';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { NewProjectDialog } from './NewProjectDialog';

export function ProjectList() {
  const projects = useStore((s) => s.projects);
  const createProject = useStore((s) => s.createProject);
  const openProject = useStore((s) => s.openProject);
  const deleteProject = useStore((s) => s.deleteProject);
  const importProject = useStore((s) => s.importProject);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onImport = async (file: File) => {
    try {
      const p = importProjectFile(await file.text());
      importProject(p);
      setNotice({ text: `"${p.name}" 프로젝트를 가져왔습니다.` });
    } catch (e) {
      setNotice({ text: e instanceof BackupError ? e.message : '파일을 읽지 못했습니다.', error: true });
    }
  };

  const list = Object.values(projects).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <header className="topbar">
        <h1 className="grow">
          <Logo />
        </h1>
        <button type="button" onClick={() => fileRef.current?.click()}>
          가져오기
        </button>
        <button type="button" className="primary" onClick={() => setCreating(true)}>
          + 새 프로젝트
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // 같은 파일도 다시 고를 수 있게
            if (file) onImport(file);
          }}
        />
      </header>
      <main className="project-list">
        {notice && <p className={notice.error ? 'notice error' : 'notice'}>{notice.text}</p>}
        {list.length === 0 ? (
          <div className="empty">
            <p className="muted">프로젝트가 없습니다.</p>
            <button type="button" className="primary" onClick={() => setCreating(true)}>
              + 새 프로젝트
            </button>
          </div>
        ) : (
          <ul>
            {list.map((p) => (
              <li key={p.id} className="row">
                <div className="project-info grow">
                  <span className="project-title">
                    <button type="button" className="link" onClick={() => openProject(p.id)}>
                      {p.name}
                    </button>
                    <span className="count-badge">{Object.keys(p.cards).length}</span>
                  </span>
                  {p.summary && <p className="project-summary small muted">{p.summary}</p>}
                </div>
                <time className="project-meta muted small" dateTime={p.updatedAt}>
                  {formatDateTime(p.updatedAt)}
                </time>
                <button type="button" className="icon-btn" aria-label="백업 파일 내려받기" title="백업 파일 내려받기" onClick={() => downloadProject(p)}>
                  <Icon name="download" />
                </button>
                <button type="button" className="icon-btn" aria-label="삭제" onClick={() => setDeletingId(p.id)}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {creating && (
          <NewProjectDialog
            onClose={() => setCreating(false)}
            onCreate={(name, summary) => {
              createProject(name, summary);
              setCreating(false);
            }}
          />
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
            <p className="small muted">되돌릴 수 없습니다. 필요하면 먼저 백업하세요.</p>
          </ConfirmDialog>
        )}
      </main>
    </>
  );
}

/** 2026.12.08 14:32 (현지 시각) */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
