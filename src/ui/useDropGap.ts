import { useEffect, useState } from 'react';

/** 보관함 카드를 끄는 동안 포인터가 가리키는 타임라인 자리 (스크롤에도 갱신, 밖이면 null) */
export function useDropGap(active: boolean): number | null {
  const [gap, setGap] = useState<number | null>(null);

  useEffect(() => {
    if (!active) return;
    let last: { x: number; y: number } | null = null;
    const update = () => last && setGap(gapIndexAt(last.x, last.y));
    const onMove = (e: PointerEvent | TouchEvent) => {
      const pt = 'touches' in e ? e.touches[0] : e;
      if (!pt) return;
      last = { x: pt.clientX, y: pt.clientY };
      update();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('scroll', update, true);
      setGap(null);
    };
  }, [active]);

  return gap;
}

/** 카드 중심선 기준. transform 과 무관하게 offsetTop 사용 */
function gapIndexAt(x: number, y: number): number | null {
  const pane = document.querySelector<HTMLElement>('.timeline-pane');
  const list = pane?.querySelector<HTMLElement>('.timeline');
  if (!pane || !list) return null;
  const r = pane.getBoundingClientRect();
  if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
  const top = list.getBoundingClientRect().top;
  let i = 0;
  for (const el of list.querySelectorAll<HTMLElement>(':scope > .card')) {
    if (y - top < el.offsetTop + el.offsetHeight / 2) break;
    i++;
  }
  return i;
}
