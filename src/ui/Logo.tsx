import raw from '../assets/logo.svg?raw';

// 파일 안의 <style>(README 등 단독 표시용 색)은 빼고 넣는다: 문서 전체에 퍼지지 않게, 그리고 글자색(currentColor)을 따르게
const svg = raw.replace(/<!--[\s\S]*?-->\s*/, '').replace(/<style>[\s\S]*?<\/style>\s*/, '');

/** plotto 워드마크. 높이는 CSS(.logo svg)로, 색은 글자색 */
export function Logo() {
  return <span className="logo" dangerouslySetInnerHTML={{ __html: svg }} />;
}
