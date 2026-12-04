import { domToBlob } from 'modern-screenshot';

/** 이미지에서 뺄 편집용 요소: 너비 손잡이, 아이콘 버튼(이름 변경·삭제·편집·빼기), 표시 전환, 끌기 손잡이 */
const HIDDEN = ['width-handle', 'icon-btn', 'segmented', 'grip'];
const PAD = 24;

/**
 * 화면에 보이는 타임라인(이름 + 카드)을 그대로 PNG 로 찍는다. 스크롤에 가려진 부분까지 전체 높이.
 * 타임라인이 화면에 없으면(모바일에서 보관함 탭) null.
 */
export async function captureTimeline(): Promise<Blob | null> {
  const frame = document.querySelector<HTMLElement>('.timeline-pane .tl-frame');
  if (!frame || frame.offsetParent === null) return null;
  const r = frame.getBoundingClientRect();
  return domToBlob(frame, {
    scale: 2,
    backgroundColor: '#f4f4f3', // 타임라인 바탕색 (모눈 없이)
    // 둘레 여백: border-box 라 너비·높이에 여백을 더해야 내용 너비가 그대로
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
    style: { padding: `${PAD}px`, margin: '0', maxWidth: 'none' },
    filter: (node) => !(node instanceof Element && HIDDEN.some((c) => node.classList.contains(c))),
  });
}
