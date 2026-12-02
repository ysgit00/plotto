# plotto

아이디어 카드를 드래그앤드롭으로 세로 타임라인에 배치하고, 정리된 텍스트로 출력하는 도구.
설계 문서: [docs/IDEA.md](docs/IDEA.md)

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
