import { useEffect, useState } from 'react';
import { exportTimeline, type ExportOptions } from '../domain/exportText';
import type { Project } from '../domain/types';
import { safeFileName } from '../domain/backup';
import { downloadBlob } from './download';
import { Modal } from './Modal';
import { captureTimeline } from './timelineImage';

type Props = { project: Project; timelineId: string; onClose: () => void };
type Format = ExportOptions['format'] | 'image';
const FORMATS: [Format, string][] = [
  ['markdown', 'Markdown'],
  ['text', '텍스트'],
  ['image', '이미지'],
];
type Image = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; blob: Blob; url: string };

export function ExportView({ project, timelineId, onClose }: Props) {
  const [format, setFormat] = useState<Format>('markdown');
  const [opts, setOpts] = useState<Omit<ExportOptions, 'format'>>({ withDescription: true, numbered: true });
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');
  const [image, setImage] = useState<Image>({ status: 'loading' });
  const text = format === 'image' ? '' : exportTimeline(project, timelineId, { ...opts, format });
  const timelineName = project.timelines.find((t) => t.id === timelineId)?.name ?? '';

  useEffect(() => {
    if (copy !== 'done') return;
    const t = setTimeout(() => setCopy('idle'), 1500);
    return () => clearTimeout(t);
  }, [copy]);

  // 이미지는 고를 때마다 새로 찍는다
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

  const copyOut = async () => {
    try {
      if (format === 'image') {
        if (image.status !== 'ready') return;
        await navigator.clipboard.write([new ClipboardItem({ [image.blob.type]: image.blob })]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopy('done');
    } catch {
      setCopy('failed');
    }
  };

  const save = () => {
    if (image.status !== 'ready') return;
    downloadBlob(image.blob, `${safeFileName(project.name, 'project')}-${safeFileName(timelineName, 'timeline')}.png`);
  };

  const pick = (next: Format) => {
    if (next === format) return;
    if (next === 'image') setImage({ status: 'loading' });
    setFormat(next);
    setCopy('idle');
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
          <button type="button" className="primary" onClick={copyOut} disabled={!imageReady}>
            {copy === 'done' ? '복사됨' : '복사'}
          </button>
        </>
      }
    >
      <div className="row wrap">
        <div className="segmented" role="group" aria-label="출력 형식">
          {FORMATS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={format === value} onClick={() => pick(value)}>
              {label}
            </button>
          ))}
        </div>
        {format !== 'image' && (
          <div className="row export-options push-right">
            <label className="switch">
              상세 설명
              <input
                type="checkbox"
                role="switch"
                checked={opts.withDescription}
                onChange={(e) => setOpts({ ...opts, withDescription: e.target.checked })}
              />
            </label>
            <label className="switch">
              번호
              <input type="checkbox" role="switch" checked={opts.numbered} onChange={(e) => setOpts({ ...opts, numbered: e.target.checked })} />
            </label>
          </div>
        )}
      </div>
      {copy === 'failed' && (
        <p className="notice error">
          {format === 'image' ? '이 브라우저에서는 이미지를 복사하지 못했습니다. PNG 저장을 이용하세요.' : '복사하지 못했습니다. 아래 내용을 직접 선택해 복사하세요.'}
        </p>
      )}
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
