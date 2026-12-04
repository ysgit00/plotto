import raw from '../assets/logo.svg?raw';

// 파일 안의 <style>(README 용 색)은 빼고 넣어 글자색을 따르게
const svg = raw.replace(/<!--[\s\S]*?-->\s*/, '').replace(/<style>[\s\S]*?<\/style>\s*/, '');

export function Logo() {
  return <span className="logo" dangerouslySetInnerHTML={{ __html: svg }} />;
}
