# Claude Office 작업 규칙

Tauri 2 + React 19 + TypeScript 데스크톱 앱. 자세한 구조는 `README.md`.

## 커밋 · 푸시 (항상 지킨다)

- 기능을 만들거나 일을 하나 마칠 때마다 **바로 커밋**한다. 여러 일을 한 커밋에 섞지 않는다.
- 사용자가 맡긴 **작업 하나가 끝나면 푸시**한다 (`git push origin main`). 작업 도중에는 커밋만 쌓아도 된다.
- 커밋 전에 `npx tsc --noEmit` 와 `npm test` 를 돌려 통과한 것만 커밋한다. 실패한 채로 커밋하지 않는다.
- 커밋 메시지는 영어 한 줄 요약 + (필요하면) 빈 줄 뒤 이유. `git add -A` 전에 `git status` 로 의도하지 않은 파일(빌드 결과, 비밀값)이 없는지 본다.
- 푸시한 뒤에는 무엇을 커밋했는지 해시와 함께 한두 줄로 알린다.

## 검증

- 화면을 직접 보지 못한 변경은 "눌러 봤다"고 쓰지 않는다. 확인한 것(타입 검사, 테스트, 실제 CLI 실행)과 못 한 것을 나눠 말한다.
- Claude 실행 방식(`src-tauri/src/lib.rs` 의 인자, `src/lib/bridge.ts` 의 이벤트 해석)을 바꾸면 실제 `claude -p --output-format stream-json` 로 한 번 돌려 이벤트 모양을 확인한다.
- 핵심 로직(`store.ts`, `lib/*`)은 `src/lib/*.test.ts` 에 테스트를 같이 추가한다.

## 빌드 · 실행

```
npm run tauri build -- --no-bundle   # 설치 파일 없이 exe 만 (src-tauri/target/release/claude-office.exe)
npm run dev                          # 브라우저 미리보기 (Claude 실행은 모의)
```

- 실행 중인 `claude-office.exe` 는 파일을 잡고 있어 다시 빌드하기 전에 종료해야 한다. 바탕화면 바로가기 `클로드 오피스` 는 이 exe 를 가리킨다.
- 설치 파일(NSIS) 묶기는 권한 오류로 실패한 적이 있다. exe 만으로 쓰는 데는 문제없다.

## 코드 규칙

- 세션은 코드에서 `Project`/`projects` 라는 이름을 쓴다 (UI 에서는 "세션").
- 파일과 프로세스는 `src-tauri/src/lib.rs` 의 명령으로만 건드린다. 프런트엔드에서 직접 접근하지 않는다.
- `window.confirm`, `alert` 는 웹뷰에서 멈출 수 있으니 쓰지 않는다 (`components/Confirm.tsx` 사용).
- 화면은 어두운 바탕(기본) · 얇은 구분선 · 산세리프 · 작은 모서리의 평평한 디자인이다(밝은 테마도 있음). 창 제목 줄은 기본 틀을 없애고 직접 그린다(`TitleBar`). 이모지와 장식 아이콘, 글로우, 깜빡이는 애니메이션은 넣지 않는다.
- 브라우저가 필요한 일(로그인 등)은 앱 안 브라우저(`BrowserView`, Rust `browser_*`)에서 보이게 한다. 외부 창을 띄우지 않는다.
- 하단 사용량 표시줄(`UsageBar`)은 항상 렌더링한다. 조건부로 숨기지 않는다.
- 토큰을 아낀다: Claude 에게 주는 지침(`lib/profiles.ts`)은 짧게 유지하고, 기본값은 절약 모드(낮은 노력 수준, 요청당 비용 상한)다.
- 셸 한 줄에 긴 JS 를 heredoc 으로 넣으면 따옴표가 깨진다. 파일 수정은 편집 도구로 하고, 일회용 스크립트는 파일로 써서 실행한 뒤 지운다.
