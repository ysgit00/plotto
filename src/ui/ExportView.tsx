import { useEffect, useState } from 'react';
import { exportTimeline, type ExportOptions } from '../domain/exportText';
import type { Project } from '../domain/types';
import { Modal } from './Modal';

type Props = { project: Project; timelineId: string; onClose: () => void };

export function ExportView({ project, timelineId, onClose }: Props) {
  const [opts, setOpts] = useState<ExportOptions>({ format: 'markdown', withDescription: true, numbered: true });
  const [copied, setCopied] = useState(false);
  const text = exportTimeline(project, timelineId, opts);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  return (
    <Modal
      title="출력"
      onClose={onClose}
      footer={
        <button type="button" className="primary" onClick={copy}>
          {copied ? '복사됨' : '복사'}
        </button>
      }
    >
      <div className="row wrap">
        <select
          value={opts.format}
          onChange={(e) => setOpts({ ...opts, format: e.target.value as ExportOptions['format'] })}
        >
          <option value="markdown">Markdown</option>
          <option value="text">일반 텍스트</option>
        </select>
        <label className="check">
          <input
            type="checkbox"
            checked={opts.withDescription}
            onChange={(e) => setOpts({ ...opts, withDescription: e.target.checked })}
          />
          상세 설명
        </label>
        <label className="check">
          <input type="checkbox" checked={opts.numbered} onChange={(e) => setOpts({ ...opts, numbered: e.target.checked })} />
          번호
        </label>
      </div>
      <pre className="export">{text}</pre>
    </Modal>
  );
}
