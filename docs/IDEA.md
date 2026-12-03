# Plotto — 아이디어 문서 (Draft v0.3)

> 아이디어 카드를 드래그앤드롭으로 일렬 배치해 "플롯 타임라인"을 만들고, 정리된 텍스트 문서로 출력해 검토하는 도구.

---

## 1. 아이디어 문서화 (원안 정리)

### 1.1 한 줄 요약
흩어진 아이디어를 **카드**로 적고, 카드를 **타임라인** 위에 순서대로 끌어다 놓아 이야기·기획의 흐름을 짠 뒤, **출력** 버튼으로 깔끔한 텍스트 문서로 본다.

### 1.2 핵심 개념 (용어)

| 용어 | 정의 |
|------|------|
| **프로젝트 (Project)** | 최상위 관리 단위. 카드와 타임라인을 담는 그릇. |
| **카드 (Card)** | 아이디어 1개. `제목`(짧은 문장, 소제목 느낌) + `상세 설명`. 프로젝트에 소속. |
| **타임라인 (Timeline)** | 카드를 일렬로 배치한 순서 목록. 한 프로젝트에 여러 개 가능. |
| **출력 (Export / Preview)** | 타임라인의 카드들을 순서대로 정리한 읽기 전용 텍스트 문서. 파일 생성 없이 화면에 표시. |

### 1.3 원안 요구사항

- [필수] 카드 작성: 제목 + 상세 설명
- [필수] 드래그앤드롭으로 카드를 타임라인에 일렬 배치 / 순서 변경
- [필수] 출력: 타임라인을 정리된 텍스트 문서로 검토 (파일 X)
- [필수] 프로젝트 단위 관리, 프로젝트 내 타임라인 여러 개
- [필수] 같은 프로젝트의 타임라인끼리 카드 공유
- [선택] 다른 사람과 함께 편집

---

## 2. 아이디어 확장 및 구체화

### 2.1 핵심 설계 결정: "카드 공유"의 의미

카드 공유는 이 서비스의 정체성을 결정하는 부분이라 먼저 정의한다.

**권장안: 카드 = 원본, 타임라인 = 카드를 가리키는 참조(배치) 목록**

```
Project
 ├─ Card Pool (카드 보관함)   ← 카드 원본은 여기 하나만 존재
 │   ├─ Card A
 │   ├─ Card B
 │   └─ Card C
 ├─ Timeline 1: [A] → [B] → [C]
 └─ Timeline 2: [C] → [A]        ← 같은 카드 A, C 를 참조
```

- 카드 A 를 수정하면 A 가 놓인 **모든 타임라인에 반영**된다.
- 타임라인에서 카드를 빼도 카드 자체는 보관함에 남는다 (삭제와 "빼기"를 구분).
- 카드 상세에 "이 카드가 쓰인 타임라인" 목록을 표시 → 영향 범위 파악.
- **복제(Fork)** 기능 제공: "이 타임라인에서만 다르게 쓰고 싶다"면 카드를 복사해 독립시킴.

활용 예: 같은 사건 카드로 "시간순 타임라인"과 "서술순(플래시백) 타임라인"을 동시에 비교.

### 2.2 화면 구성 (안)

```
┌──────────────────────────────────────────────────────────────┐
│ [프로젝트명 ▼]   타임라인 탭: [메인 플롯] [대안 결말] [+]     │
├───────────────┬──────────────────────────────────────────────┤
│ 카드 보관함    │  타임라인 (세로)                    [ 출력 ] │
│ 🔍 검색/필터   │  ┌────────────────────────────────────────┐ │
│ ┌───────────┐ │  │ 1. 카드 A                       ×2 ▸  │ │
│ │ 카드 A  ×2│ │  ├────────────────────────────────────────┤ │
│ │ 카드 B    │ │  │ 2. 카드 B                           ▾  │ │
│ │ 카드 C    │ │  │    상세 설명이 펼쳐져 보임...           │ │
│ │ + 새 카드 │ │  ├────────────────────────────────────────┤ │
│ └───────────┘ │  │ 3. 카드 A                       ×2 ▸  │ │
│               │  └────────────────────────────────────────┘ │
└───────────────┴──────────────────────────────────────────────┘
(모바일: 상단 탭으로 [보관함] / [타임라인] 전환)
```

- 왼쪽 보관함 → 오른쪽 타임라인으로 드래그해 배치.
- 타임라인 안에서 드래그로 순서 변경.
- 카드 클릭 → 사이드 패널/모달에서 제목·설명 편집.
- 보관함에 "아직 어느 타임라인에도 배치 안 된 카드" 필터 → 누락 아이디어 파악.

### 2.3 출력 기능 구체화

- 화면 내 **읽기 모드**로 표시 + **[복사]** 버튼 (클립보드).
- 출력 형식 선택: `일반 텍스트` / `Markdown`.
- 옵션: 번호 매기기, 상세 설명 포함/제외(제목만 = 개요 보기), 섹션 헤딩 표시.

예시 (Markdown):
```markdown
# 메인 플롯 — 프로젝트: 여름 단편

## 1. 주인공이 낡은 지도를 발견한다
할머니 집 다락에서 ... (상세 설명)

## 2. 지도의 장소가 이미 사라졌음을 안다
...
```

### 2.4 추가 기능 아이디어 (우선순위별)

**P1 — MVP 직후 있으면 좋은 것**
- **섹션 카드**: "1막", "2막", "챕터 3" 같은 제목만 있는 특수 카드. 출력 시 헤딩으로 변환.
- **카드 색상/태그**: 인물·장소·복선 등 분류. 보관함 필터.
- **실행 취소/다시 실행** (Undo/Redo).
- **타임라인 복제**: 기존 타임라인을 복사해 변주 만들기.

**P2 — 확장**
- **두 타임라인 나란히 비교** 뷰.
- **스냅샷/버전 기록**: "어제 버전의 플롯" 되돌아보기.
- **카드 간 관계**: "이 카드는 카드 X 의 복선" 같은 링크.
- **출력 템플릿**: 시놉시스형, 트리트먼트형 등.
- **가져오기**: 텍스트/Markdown 목록 붙여넣기 → 카드 일괄 생성.

**P3 — 협업 (원안의 선택 요구사항)**
- 공유 링크/이메일로 프로젝트 초대 (권한: 보기 / 편집).
- 번갈아 편집: 마지막 수정자·수정 시각 표시, 다른 사람이 바꾼 내용이 있으면 새로고침 안내.
- 카드 단위 댓글.

### 2.5 협업 구현 방식 비교

| 방식 | 설명 | 난이도 | 비고 |
|------|------|--------|------|
| A. 내보내기/가져오기 | 프로젝트를 JSON 으로 주고받기 | 낮음 | 실시간 아님. 임시 방편. |
| B. 서버 저장 + 변경 알림 | 일반 DB 저장, 낙관적 잠금(버전 비교)으로 덮어쓰기 방지 | 중간 | **채택** (결정 6). |
| C. 실시간 동기화 (CRDT) | Yjs 등으로 변경을 실시간 병합 | 중~높음 | 범위 밖. 필요해지면 재검토. |

> B 방식: 프로젝트 문서에 `version` 을 두고, 저장 시 내가 읽은 버전과 서버 버전이 다르면 "다른 사람이 수정했습니다" 알림 → 새로고침 후 다시 편집.

### 2.6 데이터 모델

**프로젝트 1개 = JSON 문서 1개.** 정규화된 테이블 대신 문서 하나로 다룬다(3.3 참고).

```ts
type Project = {
  id: string;
  name: string;
  version: number;          // 저장할 때마다 +1 (v2 충돌 감지용)
  updatedAt: string;
  cards: Record<string, Card>;  // 카드 보관함 (원본)
  timelines: Timeline[];        // 배열 순서 = 탭 순서
};

type Card = {
  id: string;
  title: string;
  description: string;      // 간단 Markdown (**굵게**, *이탤릭*, - 불릿)
  kind?: 'section';         // v1 섹션 카드
};

type Timeline = {
  id: string;
  name: string;
  items: { id: string; cardId: string }[];  // 배열 순서 = 타임라인 순서
};
```

- 타임라인은 카드를 **참조(`cardId`)** 만 한다 → 카드 공유.
- `items[].id` 는 배치마다 고유 → 같은 카드를 중복 배치해도(결정 1) 드래그 대상이 구분된다. 중복 표시(타임라인의 빈 원 노드, 보관함 `×N`) = `items` 안 같은 `cardId` 개수.
- 순서는 **배열 순서** 그대로. 문서 단위로 저장하므로 fractional indexing 같은 별도 순서 키가 필요 없다.

### 2.7 MVP 범위 제안

| 단계 | 범위 |
|------|------|
| **v0 (MVP)** | 로그인 없음, 브라우저 로컬 저장. 프로젝트/카드/타임라인 CRUD, 세로 타임라인 드래그앤드롭(PC·터치), 카드 공유(참조) + 중복 표시, 삭제 경고, 간단 서식 편집, 출력(텍스트·MD + 복사), 반응형. |
| **v1** | ~~섹션 카드~~ ✅ (보관함 `+ 섹션`/편집기 체크, 번호·중복 경고 없음, 출력 시 `##` 소제목·텍스트는 `── 제목`), ~~태그·색상~~ ✅ (`Card.tags`, 색 없이 흑백, 보관함 태그 필터, ⚙ 태그 관리: 이름 변경·병합·삭제), ~~Undo/Redo~~ ✅ (메모리 기록 50단계, Ctrl+Z · Ctrl+Shift+Z · Ctrl+Y, 상단 ↶↷), 타임라인 복제, ~~보관함 검색·미배치 필터~~ ✅, ~~JSON 내보내기/가져오기~~ ✅ (`{format:'plotto', schemaVersion, project}` 래퍼, 가져오면 항상 새 프로젝트로 추가). |
| **v2** | 계정 + 클라우드 저장, 공유(보기/편집), 번갈아 편집 + 변경 충돌 알림. |
| **v3** | 버전 기록, 댓글, 타임라인 비교 뷰. |

### 2.8 확정된 결정 사항 (Decisions)

| # | 질문 | 결정 | 구현 메모 |
|---|------|------|-----------|
| 1 | 한 타임라인에 같은 카드 중복 배치 | **허용 + 중복 표시** | 중복 배치된 카드는 타임라인 선 위 빈 원(○)으로 표시. 하나에 마우스를 올리거나 선택하면 같은 카드의 다른 위치들을 강조. 보관함 카드에는 "현재 타임라인 사용 횟수"(`×N`)를 + 버튼 왼쪽에 표시. 드롭 시 이미 있으면 토스트 알림("이미 3번째 위치에 있는 카드입니다"). |
| 2 | 사용 중인 카드 삭제 | **경고 후 삭제** | 확인 창에 사용 중인 타임라인 목록·배치 개수를 보여 주고, 확인하면 카드와 모든 배치를 함께 제거. |
| 3 | 타임라인 방향 | **세로** | 위→아래 리스트. 카드는 제목만 보이게 접고, 펼치면 상세 설명 표시. |
| 4 | 상세 설명 서식 | **간단한 서식만, 편집 중에도 서식이 바로 보이게** | 굵게(Ctrl+B), 이탤릭(Ctrl+I), 취소선(Ctrl+Shift+X), 불릿(Ctrl+Shift+8), 번호 목록(Ctrl+Shift+7). 줄 앞 `- `/`1. ` 입력 시 자동 목록. 제목·표·이미지·밑줄은 미지원. 저장은 Markdown, 출력 시 Markdown/일반 텍스트로 변환. |
| 5 | 사용 환경 | **PC 우선, 모바일 고려** | 반응형 레이아웃: PC=보관함·타임라인 2단, 모바일=탭 전환(보관함 / 타임라인). 터치 드래그는 길게 눌러 시작(스크롤과 구분). |
| 6 | 협업 수준 | **공유 후 번갈아 편집** | 실시간 동시 편집(CRDT)은 범위 밖. 동시 편집 충돌은 "저장 시 다른 사람의 최신 변경이 있으면 알림" 정도로 처리. |

---

## 3. 기술 스택 (확정안)

### 3.1 원칙

- **의존성 최소화**: 직접 짜면 50줄 이하인 기능은 라이브러리를 쓰지 않는다.
- **서버 없이 시작**: v0~v1 은 정적 SPA + 브라우저 저장. 백엔드 코드 0줄.
- **로직과 UI 분리**: 데이터 조작은 순수 함수로 모아 테스트하기 쉽게, 컴포넌트는 화면 표시만.
- **교체 가능한 저장소**: 저장은 인터페이스 하나 뒤로 숨겨 v2 에서 클라우드로 바꿀 때 UI 를 고치지 않는다.

### 3.2 스택 한눈에

| 영역 | 선택 | 이유 | 쓰지 않는 것 (이유) |
|------|------|------|----------------------|
| 언어 | **TypeScript** | 데이터 모델이 핵심이라 타입 이점이 큼 | — |
| 빌드 | **Vite** | 설정 거의 없음, 빠름 | Next.js (서버 기능 불필요, 구조가 무거움) |
| UI | **React** | DnD 라이브러리가 가장 안정적인 생태계 | Svelte (더 가볍지만 DnD·터치 선택지가 적음) |
| 드래그앤드롭 | **@dnd-kit/core + @dnd-kit/sortable** | 세로 정렬, 보관함→타임라인 이동, 마우스·터치·키보드 지원 | HTML5 기본 DnD (터치 미지원), `@dnd-kit/react` (아직 0.x) |
| 상태 | **Zustand** (+ 내장 `persist`) | 약 1KB, 스토어 하나로 끝. 저장소 연동 내장 | Redux (보일러플레이트), Context+useReducer (리렌더 관리 번거로움) |
| 로컬 저장 | **localStorage** (Zustand `persist`) | 텍스트 위주라 용량(약 5MB) 충분, 동기 API 로 단순 | Dexie/IndexedDB (지금은 과함, 부족하면 `idb-keyval` 로 교체) |
| 서식 편집 | **contentEditable + 브라우저 내장 서식 명령(`execCommand`)** | 의존성 0, 입력 중에도 서식이 보임. DOM ↔ Markdown 변환은 직접 구현. `execCommand` 는 deprecated 표시가 있으나 대체 API 가 없고 주요 브라우저가 모두 지원 | Tiptap/ProseMirror (서식 몇 개에 비해 너무 큼) |
| 서식 표시 | **직접 작성한 미니 렌더러** (굵게·이탤릭·취소선·목록 → React 요소) | 50줄 안팎, `innerHTML` 을 쓰지 않아 XSS 걱정 없음 | react-markdown/marked (필요 이상의 문법) |
| 스타일 | **일반 CSS 파일 하나** (`styles/global.css`) + CSS 변수 | 추가 도구 없음, 반응형은 media query 하나. 커지면 CSS Modules(Vite 내장)로 분리 | Tailwind·UI 키트 (설정과 의존성 증가) |
| 모달·확인창 | **네이티브 `<dialog>`** | 브라우저 내장, 포커스·ESC 처리 기본 제공 | 모달 라이브러리 |
| 라우팅 | **없음** (v0~v1) | 화면이 "프로젝트 목록 / 프로젝트" 둘뿐 → 상태로 전환 | react-router (v2 공유 링크 필요 시 `wouter` 정도만 추가) |
| ID | `crypto.randomUUID()` | 브라우저 내장 | uuid, nanoid |
| 테스트 | **Vitest** (순수 함수 위주) | Vite 와 설정 공유 | Playwright E2E (화면이 안정된 뒤 검토) |
| 린트 | **oxlint** (Vite 템플릿 기본) | 빠르고 설정 파일 하나 | ESLint+Prettier (설정 파일·플러그인 다수) |
| 배포 | **GitHub Pages** (Actions: 테스트·린트·빌드 후 배포, `base: './'`) | 레포와 한곳에서 관리, 추가 서비스 없음 | Cloudflare Pages / Netlify / Vercel |

**런타임 의존성은 5개**: `react`, `react-dom`, `zustand`, `@dnd-kit/core`, `@dnd-kit/sortable` (`@dnd-kit/utilities` 는 sortable 이 함께 사용).

### 3.3 왜 "프로젝트 = JSON 문서 1개" 인가

- 저장/불러오기/내보내기/가져오기가 모두 `JSON.stringify` / `JSON.parse` 한 번.
- Undo/Redo 는 이전 문서를 배열에 쌓아 두면 끝(v1, 라이브러리 불필요).
- v2 클라우드 저장도 **행 하나**(JSON 컬럼)로 끝나고, 충돌 감지가 `version` 비교 한 줄로 해결된다(3.6).
- 한 프로젝트의 카드 수가 수백~수천 개 수준이면 성능 문제 없음.

### 3.4 폴더 구조

```
src/
  main.tsx              # 진입점
  App.tsx               # 프로젝트 목록 ↔ 프로젝트 화면 전환
  domain/               # 순수 로직 (React 모름, 테스트 대상)
    types.ts            # Project, Card, Timeline
    project.ts          # addCard, placeCard, moveItem, deleteCard, cardMatches ... (문서 → 새 문서)
    tags.ts             # 태그 정규화·목록·이름 변경/병합·삭제
    backup.ts           # .plotto.json 내보내기/가져오기(검증)
    exportText.ts       # 타임라인 → Markdown / 일반 텍스트
    markdown.ts         # 미니 Markdown 파서·직렬화 (굵게·이탤릭·취소선·불릿·번호 목록)
    domain.test.ts      # Vitest
  store/
    useStore.ts         # Zustand 스토어: 상태 + domain 함수 호출 + persist + Undo/Redo 기록
    storage.ts          # 저장소 교체 지점 (v0: localStorage, v2: Supabase)
    store.test.ts
  ui/
    ProjectList.tsx  ProjectView.tsx  CardPool.tsx  TimelineView.tsx
    CardEditor.tsx  RichTextEditor.tsx  ExportView.tsx  TagManager.tsx
    Modal.tsx  Markdown.tsx  InlineEdit.tsx  Tag.tsx  TagInput.tsx   # 공용 조각
    hooks.ts            # useToast, useUndoShortcuts
    download.ts         # 백업 파일 내려받기 (DOM)
  styles/
    global.css          # CSS 변수(색·간격), 반응형 기준
```

### 3.5 코드 패턴 스케치

```ts
// domain/project.ts — 문서를 받아 새 문서를 돌려주는 순수 함수
export function placeCard(p: Project, timelineId: string, cardId: string, index: number): Project {
  return {
    ...p,
    timelines: p.timelines.map(t =>
      t.id !== timelineId ? t : {
        ...t,
        items: [...t.items.slice(0, index), { id: crypto.randomUUID(), cardId }, ...t.items.slice(index)],
      }),
  };
}

// store/useStore.ts — 스토어는 domain 함수를 부르기만 한다
export const useStore = create(persist<State>((set) => ({
  projects: {},
  placeCard: (pid, tid, cid, i) =>
    set(s => ({ projects: { ...s.projects, [pid]: placeCard(s.projects[pid], tid, cid, i) } })),
}), { name: 'plotto' }));
```

- 모바일 터치: dnd-kit `TouchSensor` 에 `activationConstraint: { delay: 200, tolerance: 5 }` → 길게 눌러야 드래그, 그냥 밀면 스크롤.
- 출력: `exportText(project, timelineId, { format: 'md' | 'text', withDescription })` 결과를 `<pre>` 에 보여 주고 `navigator.clipboard.writeText` 로 복사.

### 3.6 v2 (공유 · 번갈아 편집) 추가 스택

- **Supabase** 하나만 추가: 인증 + Postgres + Row Level Security(권한). 별도 백엔드 서버 코드 없음.
- 테이블 2개:

```sql
projects        (id uuid pk, owner_id uuid, name text, doc jsonb, version int, updated_at timestamptz)
project_members (project_id uuid, user_id uuid, role text check (role in ('viewer','editor')))
```

- 저장 = `update projects set doc=?, version=version+1 where id=? and version=<내가 읽은 버전>`
  → 바뀐 행이 0개면 "다른 사람이 먼저 수정했습니다. 새로고침할까요?" 알림.
- `storage.ts` 에 Supabase 구현을 추가하고 `persist` 대신 이 구현을 쓰도록 교체. UI 는 그대로.
- 실시간 동시 편집(Yjs 등)은 범위 밖.

### 3.7 대안 메모
- 더 가볍게: React 대신 **Preact**(+ `preact/compat`)도 가능하나 dnd-kit 호환성 확인 필요 → 초기에는 React 유지.
- 데스크톱 앱이 필요해지면 같은 코드를 **Tauri** 로 감싸 배포.
