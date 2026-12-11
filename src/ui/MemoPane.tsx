import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import { RichTextEditor } from './RichTextEditor';

type Props = {
  memo: string;
  /** mergeKey: 포커스를 받을 때마다 새로. 한 번 편집하는 동안의 변경은 되돌리기 한 칸 */
  onChange: (memo: string, mergeKey: string) => void;
};

export function MemoPane({ memo, onChange }: Props) {
  const session = useRef('');
  // 편집기는 처음 값만 읽으므로, 되돌리기처럼 바깥에서 바뀌면 다시 띄운다
  const emitted = useRef(memo);
  const [revision, setRevision] = useState(0);
  useLayoutEffect(() => {
    if (memo === emitted.current) return;
    emitted.current = memo;
    setRevision((r) => r + 1);
  }, [memo]);

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) session.current = crypto.randomUUID();
  };

  return (
    <div className="memo" onFocus={onFocus}>
      <RichTextEditor
        key={revision}
        className="fill"
        value={memo}
        headings
        label="메모"
        onChange={(md) => {
          emitted.current = md;
          onChange(md, session.current);
        }}
      />
    </div>
  );
}
