import { useEffect, useState } from 'react';
import { exportTimeline, type ExportOptions } from '../domain/exportText';
import type { Project } from '../domain/types';
import { safeFileName } from '../domain/backup';
import { downloadBlob } from './download';
import { Modal } from './Modal';
import { captureTimeline } from './timelineImage';

type Props = { project: Project; timelineId: string; onClose: () => void };
type Format = ExportOptions['format'] | 'image';
type Image = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; blob: Blob; url: string };

export function ExportView({ project, timelineId, onClose }: Props) {
  const [format, setFormat] = useState<Format>('markdown');
  const [opts, setOpts] = useState<Omit<ExportOptions, 'format'>>({ withDescription: true, numbered: true });
  const [copied, setCopied] = useState(false);
  const [image, setImage] = useState<Image>({ status: 'loading' });
  const text = format === 'image' ? '' : exportTimeline(project, timelineId, { ...opts, format });
  const timelineName = project.timelines.find((t) => t.id === timelineId)?.name ?? '';

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  // 이미지: 고를 때마다 지금 화면의 타임라인을 새로 찍는다
  useEffect(() => {
    if (format !== 'image') return;
    let cancelled = false;
    let url = '';
    captureTimeline()
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setImage({ status: 'error', message: '타임라인 화면에서 다시 시도하세요.' });
          return;
        }
        url = URL.createObjectURL(blob);
        setImage({ status: 'ready', blob, url });
      })
      .catch(() => !cancelled && setImage({ status: 'error', message: '이미지를 만들지 못했습니다.' }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [format]);

  const copy = async () => {
    if (format === 'image') {
      if (image.status !== 'ready') return;
      await navigator.clipboard.write([new ClipboardItem({ [image.blob.type]: image.blob })]);
    } else {
      await navigator.clipboard.writeText(text);
    }
    setCopied(true);
  };

  const save = () => {
    if (image.status !== 'ready') return;
    downloadBlob(image.blob, `${safeFileName(project.name, 'project')}-${safeFileName(timelineName, 'timeline')}.png`);
  };

  const imageReady = format !== 'image' || image.status === 'ready';

  return (
    <Modal
      title="출력"
      onClose={onClose}
      footer={
        <>
          {format === 'image' && (
            <button type="button" onClick={save} disabled={!imageReady}>
              PNG 저장
            </button>
          )}
          <button type="button" className="primary" onClick={copy} disabled={!imageReady}>
            {copied ? '복사됨' : '복사'}
          </button>
        </>
      }
    >
      <div className="row wrap">
        <select
          value={format}
          onChange={(e) => {
            const next = e.target.value as Format;
            if (next === 'image') setImage({ status: 'loading' });
            setFormat(next);
          }}
        >
          <option value="markdown">Markdown</option>
          <option value="text">일반 텍스트</option>
          <option value="image">이미지 (PNG)</option>
        </select>
        {format !== 'image' && (
          <>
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
          </>
        )}
      </div>
      {format === 'image' ? (
        <div className="export export-image">
          {image.status === 'ready' && <img src={image.url} alt={`${timelineName} 타임라인 이미지`} />}
          {image.status === 'loading' && <p className="muted">이미지를 만드는 중…</p>}
          {image.status === 'error' && <p className="muted">{image.message}</p>}
        </div>
      ) : (
        <pre className="export">{text}</pre>
      )}
    </Modal>
  );
}
