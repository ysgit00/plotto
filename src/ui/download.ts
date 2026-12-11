import { exportProjectFile } from '../domain/backup';
import type { Project } from '../domain/types';

/** 파일 이름에 못 쓰는 문자는 _ 로, 비면 fallback */
export function safeFileName(name: string, fallback: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || fallback;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // 바로 지우면 Safari 에서 끊길 수 있다
}

export function downloadProject(p: Project) {
  const blob = new Blob([exportProjectFile(p)], { type: 'application/json' });
  downloadBlob(blob, `${safeFileName(p.name, 'project')}.plotto.json`);
}
