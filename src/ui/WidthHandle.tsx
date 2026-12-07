import { useState } from 'react';

type Props = {
  width: number;
  min: number;
  max: number;
  /** 더블클릭하면 돌아갈 너비 */
  defaultWidth: number;
  onChange: (width: number) => void;
};

/** 가운데 정렬 영역의 오른쪽 끝을 끌어 너비 조절 (양쪽으로 늘어나므로 이동량 ×2) */
export function WidthHandle({ width, min, max, defaultWidth, onChange }: Props) {
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    // 보이는 폭까지만: 88 = pane 여백 32 + 손잡이 16 + 선 영역 40 (.tl-frame 과 맞춤)
    const limit = Math.max(min, Math.min(max, (el.parentElement?.parentElement?.clientWidth ?? max) - 88));
    const startX = e.clientX;
    const startW = Math.min(width, limit);
    const move = (ev: PointerEvent) => {
      const w = startW + 2 * (ev.clientX - startX);
      onChange(Math.round(Math.min(Math.max(w, min), limit)));
    };
    const up = () => {
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <div
      className="width-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="카드 너비"
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      data-dragging={dragging || undefined}
      title="카드 너비 · 더블클릭: 기본값"
      onPointerDown={onPointerDown}
      onDoubleClick={() => onChange(defaultWidth)}
    />
  );
}
