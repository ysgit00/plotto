import { backupFileName, exportProjectFile } from '../domain/backup';
import type { Project } from '../domain/types';

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // 바로 지우면 Safari 에서 끊길 수 있다
}

export function downloadProject(p: Project) {
  downloadBlob(new Blob([exportProjectFile(p)], { type: 'application/json' }), backupFileName(p));
}

