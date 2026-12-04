<h1><img src="src/assets/logo.svg" alt="plotto" height="48"></h1>

아이디어 카드를 드래그앤드롭으로 세로 타임라인에 배치하고, 정리된 텍스트나 이미지로 출력하는 도구.
설계 문서: [docs/IDEA.md](docs/IDEA.md)

사용: https://ysgit00.github.io/plotto/ (main 에 push 하면 GitHub Actions 가 자동 배포)

## 실행

```bash
npm install
npm run dev      # 개발 서버
npm test         # domain 단위 테스트 (Vitest)
npm run lint     # oxlint
npm run build    # 타입 검사 + 프로덕션 빌드 (dist/)
```

데이터는 브라우저 localStorage(`plotto` 키)에 저장된다.
프로젝트 화면의 **백업**(또는 목록의 ⤓)으로 `.plotto.json` 파일을 내려받고, 목록의 **가져오기**로 불러올 수 있다(항상 새 프로젝트로 추가).
데이터는 기기·브라우저마다 따로 저장되므로, 다른 기기로 옮길 때는 백업 파일을 사용한다.
