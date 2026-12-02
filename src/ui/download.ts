import { backupFileName, exportProjectFile } from '../domain/backup';
import type { Project } from '../domain/types';

export function downloadProject(p: Project) {
  const blob = new Blob([exportProjectFile(p)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName(p);
  a.click();
  URL.revokeObjectURL(url);
}
