import raw from '../assets/logo.svg?raw';

// README 용 <style> 은 빼고 글자색을 따르게
const svg = raw.replace(/<!--[\s\S]*?-->\s*/, '').replace(/<style>[\s\S]*?<\/style>\s*/, '');

export function Logo() {
  return <span className="logo" dangerouslySetInnerHTML={{ __html: svg }} />;
}
