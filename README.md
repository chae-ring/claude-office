# 클로드 오피스 (Claude Office)

**일을 맡기면 Claude Code 가 내 PC 에서 처리하는 Windows 데스크톱 앱.**
서버 · DB · Docker 없이 Tauri 앱 하나로 돈다. (예전 AI Agent Office 를 다시 만든 것)

가운데는 **진행 화면**, 오른쪽은 **대화**, 맨 아래는 항상 떠 있는 **사용량 표시줄**.

| 프로젝트 종류 | 하는 일 | Claude 가 쓰는 도구 |
| - | - | - |
| 프로젝트 개발 | 앱 · 사이트 · 도구를 만든다 | 파일 읽기/쓰기 · 제한된 셸(`npm` `node` `git` …) |
| 자동화 | 뉴스 크롤링 · 글 올리기 같은 반복 작업을 스크립트로 만든다 | 위 + 웹 읽기/검색. 외부에 글을 올리는 일은 실행 전에 먼저 묻는다 |
| 문서작업 | 기획서 · 보고서 · 정리 문서 | 파일 읽기/쓰기 · 웹 검색 (셸 없음) |

## 화면

- **진행** : Claude 가 한 일(파일 만들기 · 명령 실행 · 웹 검색)이 시간순으로 쌓이고, 만든·고친 파일 수와 실행한 명령 수가 보인다.
- **결과 파일** : 프로젝트 폴더의 결과물을 바로 열어 본다(마크다운 · 텍스트 · HTML 미리보기).
- **대화** : 같은 세션을 이어 가며(`--resume`) 수정을 요청한다. 종류별 시작 예시가 있다.
- **사용량 표시줄** : 작업 상태 · 5시간/주간 한도 · 토큰 · 비용. 작업 중에도 사라지지 않는다.

## 구조

```
src/                     React 19 + TypeScript + zustand (디자인은 claude.ai 기본 디자인을 따른다)
  lib/profiles.ts        프로젝트 종류별 도구 · 지침 · 시작 예시
  lib/bridge.ts          Tauri 명령 호출 · claude stream-json 해석 (브라우저에서는 모의 실행)
  components/            Progress · Chat · UsageBar
src-tauri/src/lib.rs     claude 실행 · 취소 · 파일 목록/읽기 · 저장 (파일/프로세스는 이 명령들로만)
```

- 데이터: `문서\ClaudeOffice\office.json`, 프로젝트 파일: `문서\ClaudeOffice\projects\<이름>\`
- Claude 는 `--safe-mode --setting-sources ""` 로 돌아 사용자의 CLAUDE.md · 훅 · MCP 에 영향받지 않고, 프로젝트 폴더에서만 일한다.

## 개발

필요: Node 24+, Rust + MSVC Build Tools, Claude Code 로그인.

```
npm install
npm run dev             # 브라우저 미리보기 (실행은 모의)
npm run tauri dev       # 실제 앱
npm run tauri build     # 설치 파일(NSIS) · exe
npm run build:app       # 서버 없이 file:// 로 여는 단일 html (scripts/ClaudeOffice.cmd 가 앱 창으로 연다)
```
