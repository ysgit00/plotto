import { backupFileName, exportProjectFile } from '../domain/backup';
import type { Project } from '../domain/types';

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadProject(p: Project) {
  downloadBlob(new Blob([exportProjectFile(p)], { type: 'application/json' }), backupFileName(p));
}

