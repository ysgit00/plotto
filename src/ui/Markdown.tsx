import type { ReactNode } from 'react';
import { parseMarkdown, type Inline } from '../domain/markdown';

function renderInline(parts: Inline[]) {
  return parts.map((s, i) => {
    let node: ReactNode = s.text;
    if (s.strike) node = <s>{node}</s>;
    if (s.italic) node = <em>{node}</em>;
    if (s.bold) node = <strong>{node}</strong>;
    return <span key={i}>{node}</span>;
  });
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="md">
      {parseMarkdown(source).map((b, i) => {
        if (b.type === 'heading') return <h3 key={i}>{renderInline(b.parts)}</h3>;
        if (b.type !== 'list') {
          const Block = b.type === 'quote' ? 'blockquote' : 'p';
          return (
            <Block key={i}>
              {b.lines.map((line, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {renderInline(line)}
                </span>
              ))}
            </Block>
          );
        }
        const List = b.ordered ? 'ol' : 'ul';
        return (
          <List key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
