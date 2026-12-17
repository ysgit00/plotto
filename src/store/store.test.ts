import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from './useStore';

const cur = () => {
  const s = useStore.getState();
  return s.projects[s.currentProjectId!];
};

describe('undo/redo', () => {
  beforeEach(() => useStore.setState({ projects: {}, currentProjectId: null, past: [], future: [], mergeKey: null }));

  it('편집을 되돌리고 다시 실행한다. version 은 계속 증가한다', () => {
    const s = useStore.getState();
    s.createProject('p');
    s.addCard({ title: 'a', description: '' });
    s.renameProject('q');
    expect(cur().name).toBe('q');

    s.undo();
    expect(cur().name).toBe('p');
    s.undo();
    expect(Object.keys(cur().cards)).toHaveLength(0);
    s.undo(); // 기록 없음 → 무시
    expect(cur().version).toBe(4);

    s.redo();
    s.redo();
    expect(cur().name).toBe('q');
    expect(cur().version).toBe(6);
  });

  it('새 편집은 redo 기록을 지우고, 다른 프로젝트를 열면 기록이 비워진다', () => {
    const s = useStore.getState();
    s.createProject('p');
    s.renameProject('q');
    s.undo();
    s.renameProject('r');
    expect(useStore.getState().future).toHaveLength(0);

    s.openProject(null);
    expect(useStore.getState().past).toHaveLength(0);
  });

  it('같은 키로 이어지는 메모 편집은 되돌리기 한 칸이다', () => {
    const s = useStore.getState();
    s.createProject('p');
    const note = cur().notes[0].id;
    s.updateNote(note, { content: 'a' }, 'k1');
    s.updateNote(note, { content: 'ab' }, 'k1');
    s.updateNote(note, { content: 'abc' }, 'k1');
    expect(useStore.getState().past).toHaveLength(1);

    s.updateNote(note, { content: 'abcd' }, 'k2'); // 새 편집
    expect(useStore.getState().past).toHaveLength(2);

    s.undo();
    expect(cur().notes[0].content).toBe('abc');
    s.updateNote(note, { content: 'abcX' }, 'k2'); // 되돌린 뒤엔 같은 키여도 새 칸
    expect(useStore.getState().past).toHaveLength(2);
    s.undo();
    s.undo();
    expect(cur().notes[0].content).toBe('');
  });
});
