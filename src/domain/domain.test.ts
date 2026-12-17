import { describe, expect, it } from 'vitest';
import { BackupError, exportProjectFile, importProjectFile } from './backup';
import { exportTimeline } from './exportText';
import { parseInline, parseLines, parseMarkdown, serializeLines, toPlainText, type Line } from './markdown';
import * as P from './project';
import { deleteTag, normalizeTag, renameTag, sortTags, tagCounts } from './tags';

function setup() {
  let p = P.createProject('여름 단편');
  p = P.addCard(p, { title: '지도 발견', description: '다락에서 **낡은** 지도' });
  p = P.addCard(p, { title: '장소 소멸', description: '' });
  const [a, b] = Object.keys(p.cards);
  const tid = p.timelines[0].id;
  return { p, a, b, tid };
}

describe('project', () => {
  it('마지막 타임라인은 지우지 않는다', () => {
    const { p, tid } = setup();
    expect(P.deleteTimeline(p, tid)).toBe(p);
  });

  it('설명은 한 줄로 다듬고, 비우면 지운다', () => {
    const { p } = setup();
    const q = P.setProjectSummary(p, '  바닷가\n마을  ');
    expect(q.summary).toBe('바닷가 마을');
    expect(P.setProjectSummary(q, '   ')).not.toHaveProperty('summary');
    expect(P.setProjectSummary(p, 'x'.repeat(100)).summary).toHaveLength(P.SUMMARY_MAX);
  });

  it('카드 중복 배치를 허용하고 개수를 센다', () => {
    const { p, a, b, tid } = setup();
    let q = P.placeCard(p, tid, a);
    q = P.placeCard(q, tid, b);
    q = P.placeCard(q, tid, a, 0);
    const t = q.timelines[0];
    expect(t.items.map((i) => i.cardId)).toEqual([a, a, b]);
    expect(new Set(t.items.map((i) => i.id)).size).toBe(3);
    expect(P.countByCard(t).get(a)).toBe(2);
  });

  it('카드를 삭제하면 모든 타임라인의 배치도 제거된다', () => {
    const { p, a, b, tid } = setup();
    let q = P.addTimeline(p, '대안');
    const tid2 = q.timelines[1].id;
    q = P.placeCard(P.placeCard(P.placeCard(q, tid, a), tid, b), tid2, a);
    expect(P.cardUsage(q, a)).toEqual([
      { timelineId: tid, timelineName: '타임라인 1', count: 1 },
      { timelineId: tid2, timelineName: '대안', count: 1 },
    ]);

    q = P.deleteCard(q, a);
    expect(q.cards[a]).toBeUndefined();
    expect(q.timelines.flatMap((t) => t.items.map((i) => i.cardId))).toEqual([b]);
  });

  it('타임라인 복제: 배치만 새로, 카드는 공유, 원본 바로 뒤', () => {
    const { p, a, b, tid } = setup();
    let q = P.addTimeline(P.placeCard(P.placeCard(p, tid, a), tid, b), '대안');
    q = P.duplicateTimeline(q, tid);
    const [orig, copy] = q.timelines;
    expect(q.timelines.map((t) => t.name)).toEqual(['타임라인 1', '타임라인 1 (사본)', '대안']);
    expect(copy.items.map((i) => i.cardId)).toEqual([a, b]);
    expect(copy.items.some((i) => orig.items.some((o) => o.id === i.id))).toBe(false);
    expect(Object.keys(q.cards)).toHaveLength(2);
    expect(P.duplicateTimeline(q, tid).timelines[1].name).toBe('타임라인 1 (사본 2)');
  });

  it('새 카드로 분리: 그 배치만 새 카드로, 원본과 다른 배치는 그대로', () => {
    const { p, a, tid } = setup();
    let q = P.addTimeline(P.placeCard(P.placeCard(p, tid, a), tid, a), '대안');
    q = P.placeCard(q, q.timelines[1].id, a);
    const [first, second] = q.timelines[0].items;
    const r = P.forkItem(q, tid, second.id);
    const forked = r.timelines[0].items[1].cardId;
    expect(forked).not.toBe(a);
    expect(r.cards[forked]).toMatchObject({ title: '지도 발견 (사본)', description: q.cards[a].description });
    expect(r.timelines[0].items[0]).toEqual(first);
    expect(r.timelines[1].items[0].cardId).toBe(a);
    expect(r.cards[a]).toEqual(q.cards[a]);
    const s = P.forkItem(q, tid, first.id, { title: '고친 제목', description: '' });
    expect(s.cards[s.timelines[0].items[0].cardId]).toMatchObject({ title: '고친 제목', description: '' });
  });

  it('카드 복제: 원본 바로 뒤에 (사본), 배치는 그대로', () => {
    const { p, a, b, tid } = setup();
    const q = P.duplicateCard(P.placeCard(p, tid, a), a);
    const ids = Object.keys(q.cards);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe(a);
    expect(ids[2]).toBe(b);
    expect(q.cards[ids[1]]).toMatchObject({ title: '지도 발견 (사본)', description: p.cards[a].description });
    expect(q.timelines[0].items.map((i) => i.cardId)).toEqual([a]);
  });

  it('타임라인 순서 바꾸기', () => {
    const { p } = setup();
    const q = P.addTimeline(P.addTimeline(p, 'B'), 'C');
    expect(P.moveTimeline(q, 2, 0).timelines.map((t) => t.name)).toEqual(['C', '타임라인 1', 'B']);
    expect(P.moveTimeline(q, 0, 5)).toBe(q);
  });

  it('비교 표시: 번호는 양쪽에 있는 카드만(챕터 제외), 상대편 번호, 한쪽에만', () => {
    const { p, a, b, tid } = setup();
    let q = P.addCard(p, { title: '1막', description: '', kind: 'chapter' });
    const ch = Object.keys(q.cards)[2];
    q = P.addTimeline(q, 'B');
    const tid2 = q.timelines[1].id;
    for (const c of [ch, a, b]) q = P.placeCard(q, tid, c);
    q = P.placeCard(q, tid2, a);
    const [t1, t2] = q.timelines;
    const m = P.compareMarks(q, t1, t2);
    expect(t1.items.map((i) => m.get(i.id))).toEqual([
      { no: undefined, otherNo: undefined, only: true },
      { no: 1, otherNo: 1, only: false },
      { no: undefined, otherNo: undefined, only: true },
    ]);
  });

  it('메모: 바뀐 게 없으면 그대로, 마지막 메모는 지우지 않는다', () => {
    const { p } = setup();
    const [first] = p.notes;
    const q = P.updateNote(p, first.id, { content: '내용' });
    expect(P.updateNote(q, first.id, { content: '내용' })).toBe(q);
    expect(P.deleteNote(q, first.id)).toBe(q);
    const r = P.addNote(q, '설정');
    expect(r.notes.map((n) => [n.name, n.content])).toEqual([['메모 1', '내용'], ['설정', '']]);
    expect(P.deleteNote(r, first.id).notes.map((n) => n.name)).toEqual(['설정']);
  });

  it('하나뿐이던 메모(memo)를 첫 메모로 옮긴다. 이미 옮겼으면 그대로', () => {
    const { notes: _n, ...old } = setup().p;
    const q = P.migrateMemo({ ...old, memo: '옛 메모' });
    expect(q).toEqual({ ...old, notes: [{ id: expect.any(String), name: '메모 1', content: '옛 메모' }] });
    expect(P.migrateMemo(old).notes.map((n) => n.content)).toEqual(['']);
    expect(P.migrateMemo(q)).toEqual(q);
  });

  it('moveItem 은 순서를 바꾸고, 범위 밖이면 그대로 둔다', () => {
    const { p, a, b, tid } = setup();
    const q = P.placeCard(P.placeCard(p, tid, a), tid, b);
    expect(P.moveItem(q, tid, 0, 1).timelines[0].items.map((i) => i.cardId)).toEqual([b, a]);
    expect(P.moveItem(q, tid, 0, 5).timelines[0].items).toBe(q.timelines[0].items);
  });
});

describe('markdown', () => {
  it('굵게·이탤릭·취소선·불릿·번호 목록을 파싱한다', () => {
    expect(parseMarkdown('a **b** *c* ~~d~~\n- x\n1. y')).toEqual([
      {
        type: 'paragraph',
        lines: [
          [
            { text: 'a ' },
            { text: 'b', bold: true },
            { text: ' ' },
            { text: 'c', italic: true },
            { text: ' ' },
            { text: 'd', strike: true },
          ],
        ],
      },
      { type: 'list', ordered: false, items: [{ parts: [{ text: 'x' }], children: [] }] },
      { type: 'list', ordered: true, items: [{ parts: [{ text: 'y' }], children: [] }] },
    ]);
  });

  it('중첩 서식을 읽는다', () => {
    expect(parseInline('*a **b** c*')).toEqual([
      { text: 'a ', italic: true },
      { text: 'b', bold: true, italic: true },
      { text: ' c', italic: true },
    ]);
  });

  it('편집기 줄 → 문자열 → 줄 왕복이 보존된다 (서식 문자·목록 기호 이스케이프 포함)', () => {
    const lines: Line[] = [
      { kind: 'text', parts: [{ text: '2 * 3 = 6 ~~' }, { text: '굵게', bold: true }, { text: '+기울임', bold: true, italic: true }] },
      { kind: 'text', parts: [] },
      { kind: 'text', parts: [{ text: '- 목록 아님' }] },
      { kind: 'text', parts: [{ text: '1. 이것도' }] },
      { kind: 'ordered', parts: [{ text: '첫째' }] },
      { kind: 'ordered', parts: [{ text: '둘째', strike: true }] },
      { kind: 'bullet', parts: [{ text: 'a', italic: true }, { text: 'b', bold: true }] },
    ];
    const md = serializeLines(lines);
    expect(md).toBe(
      '2 \\* 3 = 6 \\~\\~**굵게*+기울임***\n\n\\- 목록 아님\n1\\. 이것도\n1. 첫째\n2. ~~둘째~~\n- *a***b**',
    );
    expect(parseLines(md)).toEqual(lines);
  });

  it('일반 텍스트로 변환할 때 기호를 걷어낸다', () => {
    expect(toPlainText('**굵게** 와 *기울임*\n- 항목\n1. 하나\n1. 둘')).toBe('굵게 와 기울임\n• 항목\n1. 하나\n2. 둘');
  });

  it('인용: 이어진 줄은 한 블록, 안의 목록 기호는 글자로, 일반 줄의 > 는 이스케이프', () => {
    expect(parseMarkdown('> 첫 줄\n> - 둘째\n끝')).toEqual([
      { type: 'quote', lines: [[{ text: '첫 줄' }], [{ text: '- 둘째' }]] },
      { type: 'paragraph', lines: [[{ text: '끝' }]] },
    ]);
    const lines: Line[] = [
      { kind: 'quote', parts: [{ text: '대사', bold: true }] },
      { kind: 'quote', parts: [] },
      { kind: 'text', parts: [{ text: '> 글자' }] },
    ];
    const md = serializeLines(lines);
    expect(md).toBe('> **대사**\n>\n\\> 글자');
    expect(parseLines(md)).toEqual(lines);
    expect(toPlainText(md)).toBe('│ 대사\n│ \n> 글자');
  });
});

describe('목록 들여쓰기', () => {
  const li = (kind: 'bullet' | 'ordered', text: string, depth = 0): Line => ({ kind, parts: [{ text }], ...(depth && { depth }) });

  it('왕복이 보존되고, 번호는 단계마다 따로 센다', () => {
    const lines = [li('ordered', 'a'), li('bullet', 'b', 1), li('ordered', 'c', 2), li('ordered', 'd', 2), li('ordered', 'e'), li('ordered', 'f', 1)];
    const md = serializeLines(lines);
    expect(md).toBe('1. a\n    - b\n        1. c\n        2. d\n2. e\n    1. f');
    expect(parseLines(md)).toEqual(lines);
    expect(toPlainText(md)).toBe('1. a\n    • b\n        1. c\n        2. d\n2. e\n    1. f');
  });

  it('공백 2칸·탭도 읽고, 첫 줄은 항상 맨 바깥, 너무 깊으면 마지막 단계로', () => {
    const depths = (src: string) => parseLines(src).map((l) => l.depth ?? 0);
    expect(depths('- a\n  - b\n    - c\n      - d\n  - e\n - f')).toEqual([0, 1, 2, 2, 1, 0]);
    expect(depths('1. a\n\t- b')).toEqual([0, 1]);
    expect(depths('    - a\n    - b\n글\n    - c')).toEqual([0, 0, 0, 0]);
    expect(serializeLines([li('bullet', 'a', 2), li('bullet', 'b', 2)])).toBe('- a\n    - b');
  });

  it('하위 목록은 부모 항목 안에 든다', () => {
    const item = (text: string, children: unknown[] = []) => ({ parts: [{ text }], children });
    expect(parseMarkdown('- a\n  1. b\n  - c\n- d')).toEqual([
      {
        type: 'list',
        ordered: false,
        items: [
          item('a', [
            { type: 'list', ordered: true, items: [item('b')] },
            { type: 'list', ordered: false, items: [item('c')] },
          ]),
          item('d'),
        ],
      },
    ]);
  });
});

describe('heading', () => {
  it('소제목 줄을 읽고 쓰며, 일반 줄의 ## 는 이스케이프', () => {
    const lines: Line[] = [
      { kind: 'heading', parts: [{ text: '인물' }] },
      { kind: 'heading', parts: [] },
      { kind: 'text', parts: [{ text: '## 글자' }] },
    ];
    const md = serializeLines(lines);
    expect(md).toBe('## 인물\n##\n\\## 글자');
    expect(parseLines(md)).toEqual(lines);
    expect(toPlainText(md)).toBe('인물\n\n## 글자');
    expect(parseMarkdown('## 인물\n설명')).toEqual([
      { type: 'heading', parts: [{ text: '인물' }] },
      { type: 'paragraph', lines: [[{ text: '설명' }]] },
    ]);
  });
});

describe('cardMatches', () => {
  const card = { id: 'x', title: 'Map 발견', description: '다락에서 **낡은** 지도', tags: ['복선'] };
  it.each([
    ['', true],
    ['map', true],
    ['낡은 지도', true], // 서식 기호 없이, 여러 단어 AND
    ['**낡은**', false],
    ['#복선', true],
    ['지도 없음', false],
  ])('%s → %s', (q, expected) => expect(P.cardMatches(card, q)).toBe(expected));
});

describe('exportTimeline', () => {
  it('Markdown·일반 텍스트로 출력한다', () => {
    const { p, a, b, tid } = setup();
    const q = P.placeCard(P.placeCard(p, tid, a), tid, b);

    expect(exportTimeline(q, tid, { format: 'markdown', withDescription: true, numbered: true })).toBe(
      '# 타임라인 1 — 여름 단편\n\n### 1. 지도 발견\n다락에서 **낡은** 지도\n\n### 2. 장소 소멸\n',
    );
    expect(exportTimeline(q, tid, { format: 'text', withDescription: true, numbered: false })).toBe(
      '타임라인 1 — 여름 단편\n\n지도 발견\n   다락에서 낡은 지도\n\n장소 소멸\n',
    );
  });

  it('챕터는 번호 없는 소제목이 되고 번호를 건너뛴다', () => {
    const { p, a, b, tid } = setup();
    let q = P.addCard(p, { title: '1막', description: '*발단*', kind: 'chapter' });
    const s = Object.keys(q.cards).find((id) => q.cards[id].kind === 'chapter')!;
    for (const id of [s, a, s, b]) q = P.placeCard(q, tid, id);

    expect(exportTimeline(q, tid, { format: 'markdown', withDescription: true, numbered: true })).toBe(
      '# 타임라인 1 — 여름 단편\n\n## 1막\n*발단*\n\n### 1. 지도 발견\n다락에서 **낡은** 지도\n\n## 1막\n*발단*\n\n### 2. 장소 소멸\n',
    );
    expect(exportTimeline(q, tid, { format: 'text', withDescription: false, numbered: true })).toBe(
      '타임라인 1 — 여름 단편\n\n── 1막\n\n1. 지도 발견\n\n── 1막\n\n2. 장소 소멸\n',
    );
  });
});

describe('backup', () => {
  it('내보낸 파일을 가져오면 같은 내용의 새 프로젝트가 된다', () => {
    const { p, a, tid } = setup();
    const q = P.placeCard(p, tid, a);
    const imported = importProjectFile(exportProjectFile(q));
    expect(imported.id).not.toBe(q.id);
    expect(imported.name).toBe(q.name);
    expect(imported.cards).toEqual(q.cards);
    expect(imported.timelines).toEqual(q.timelines);
  });

  it('프로젝트 설명도 함께 옮긴다', () => {
    const { p } = setup();
    expect(importProjectFile(exportProjectFile(P.setProjectSummary(p, '바닷가 마을'))).summary).toBe('바닷가 마을');
    expect(importProjectFile(exportProjectFile(p))).not.toHaveProperty('summary');
  });

  it('메모도 함께 옮긴다', () => {
    const { p } = setup();
    const q = P.addNote(P.updateNote(p, p.notes[0].id, { content: '## 인물\n- 하나' }), '설정');
    expect(importProjectFile(exportProjectFile(q)).notes).toEqual(q.notes);
  });

  it('메모가 하나뿐이던 버전 1 파일은 첫 메모로 옮긴다', () => {
    const { p } = setup();
    const file = JSON.parse(exportProjectFile(p));
    file.schemaVersion = 1;
    delete file.project.notes;
    expect(importProjectFile(JSON.stringify(file)).notes.map((n) => n.content)).toEqual(['']);
    file.project.memo = '옛 메모';
    const imported = importProjectFile(JSON.stringify(file));
    expect(imported.notes.map((n) => [n.name, n.content])).toEqual([['메모 1', '옛 메모']]);
    expect(imported).not.toHaveProperty('memo');
  });

  it('타임라인이 없으면 하나 만든다', () => {
    const { p } = setup();
    const file = JSON.parse(exportProjectFile(p));
    file.project.timelines = [];
    expect(importProjectFile(JSON.stringify(file)).timelines).toHaveLength(1);
  });

  it('없는 카드를 가리키는 배치는 버린다', () => {
    const { p, a, tid } = setup();
    const file = JSON.parse(exportProjectFile(P.placeCard(p, tid, a)));
    file.project.timelines[0].items.push({ id: 'x', cardId: 'missing' });
    expect(importProjectFile(JSON.stringify(file)).timelines[0].items.map((i) => i.cardId)).toEqual([a]);
  });

  it.each([
    ['not json', 'JSON 파일이 아닙니다.'],
    ['{"format":"other"}', 'Plotto 백업 파일이 아닙니다.'],
    ['{"format":"plotto","schemaVersion":99,"project":{}}', '더 새로운 버전의 Plotto 에서 만든 파일입니다.'],
    ['{"format":"plotto","schemaVersion":1,"project":{"name":"x"}}', '프로젝트 데이터가 손상되었습니다.'],
  ])('잘못된 파일은 거부한다: %s', (text, message) => {
    expect(() => importProjectFile(text)).toThrow(new BackupError(message));
  });
});

describe('tags', () => {
  it('# 와 공백을 정리한다', () => {
    expect(normalizeTag('  ##복선  회수 ')).toBe('복선 회수');
    expect(normalizeTag('#')).toBe('');
    expect(normalizeTag('가'.repeat(40))).toHaveLength(30);
  });

  it('프로젝트 태그를 빈도순으로 모은다', () => {
    const { p, a, b } = setup();
    const q = P.updateCard(P.updateCard(p, a, { tags: ['인물', '복선'] }), b, { tags: ['복선'] });
    expect(sortTags(tagCounts(q))).toEqual(['복선', '인물']);
  });

  it('태그 이름을 바꾸면 모든 카드에 반영되고, 기존 이름이면 합쳐진다', () => {
    const { p, a, b } = setup();
    const q = P.updateCard(P.updateCard(p, a, { tags: ['복선', '인물'] }), b, { tags: ['복선'] });
    const r = renameTag(q, '복선', '#인물');
    expect(r.cards[a].tags).toEqual(['인물']);
    expect(r.cards[b].tags).toEqual(['인물']);
    expect(renameTag(q, '복선', '  ')).toBe(q);
  });

  it('태그를 삭제하면 모든 카드에서 빠지고, 비면 필드도 사라진다', () => {
    const { p, a, b } = setup();
    const q = P.updateCard(P.updateCard(p, a, { tags: ['복선', '인물'] }), b, { tags: ['복선'] });
    const r = deleteTag(q, '복선');
    expect(r.cards[a].tags).toEqual(['인물']);
    expect('tags' in r.cards[b]).toBe(false);
  });

  it('백업 가져오기에서 태그를 정리한다', () => {
    const { p, a } = setup();
    const file = JSON.parse(exportProjectFile(p));
    file.project.cards[a].tags = ['#복선', '복선', 3, ' '];
    expect(importProjectFile(JSON.stringify(file)).cards[a].tags).toEqual(['복선']);
  });
});
