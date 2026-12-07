/** 이미지에서 뺄 편집용 요소 */
const HIDDEN = ['width-handle', 'icon-btn', 'switch', 'grip'];
const PAD = 24;

/** 화면의 타임라인(이름 + 카드)을 전체 높이 PNG 로. 화면에 없으면(모바일 보관함 탭) null */
export async function captureTimeline(): Promise<Blob | null> {
  const frame = document.querySelector<HTMLElement>('.timeline-pane .tl-frame');
  if (!frame || frame.offsetParent === null) return null;
  const { domToBlob } = await import('modern-screenshot'); // 쓸 때만 내려받기
  const r = frame.getBoundingClientRect();
  return domToBlob(frame, {
    scale: 2,
    backgroundColor: '#f4f4f3', // 모눈 없는 타임라인 바탕
    // border-box 라 둘레 여백만큼 크기를 키운다
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
    style: { padding: `${PAD}px`, margin: '0', maxWidth: 'none' },
    filter: (node) => !(node instanceof Element && HIDDEN.some((c) => node.classList.contains(c))),
  });
}
