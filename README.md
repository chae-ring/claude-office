# 클로드 오피스 (Claude Office)

**일을 맡기면 Claude Code 가 내 PC 에서 처리하는 Windows 데스크톱 앱.** 서버 · DB · Docker 없이 Tauri 앱 하나로 돈다.

Claude 가 일하는 방식을 그대로 화면에 보여 주는 도구다: 기획 → 설계 → 개발 → 테스트 → 유지보수 순서로 이끌고, 한 일과 결과를 가운데에, 대화를 오른쪽에 둔다.

## 쓰는 흐름

1. **섹션 화면** : 앱을 켜면 섹션(예: 프로젝트 · 스터디 · 과제)별 세션 목록이 뜬다. 섹션은 직접 만들고 이름을 바꾸고 지울 수 있고, 세션은 섹션 사이로 옮길 수 있다.
2. **오늘 할 작업 고르기** : 세션에 체크하고 `작업 시작`.
3. **작업 창** : 왼쪽은 오늘 고른 세션 목록, 가운데는 진행 · 미리보기 · 파일, 오른쪽은 대화. 위쪽 `섹션` 버튼으로 언제든 섹션 화면으로 돌아간다.
4. **새 세션** : 하고 싶은 일을 프롬프트로 적으면 제목이 만들어지고 바로 기획부터 시작한다. 하던 작업이 있으면 프롬프트에 폴더 경로를 적거나 `폴더 선택` 으로 연결하면, 그 폴더를 읽어 현황을 파악하고 이어 간다(하던 Claude 대화 이어가기 선택 가능).

## 화면

- **진행** : 단계 막대(기획 → 유지보수), 지금 단계의 담당(기획자 · 설계자 · 개발자 · 테스터 · 운영자), 한 일의 타임라인.
- **미리보기** : 만든 HTML 화면과 마크다운 문서를 완성된 모습으로 본다. 미리보기 안의 코드는 앱의 파일 · 실행 권한을 쓸 수 없다.
- **파일** : 세션 폴더의 결과물 원문.
- **사용량 표시줄** : 맨 아래에 항상 떠 있다. 작업 상태 · 5시간/주간 한도 · 토큰 · 비용.

## 모델

설정 → 모델에서 Claude · Codex · Gemini 중 일을 맡길 도구를 고른다. 각각 내 PC에 설치되고 로그인된 CLI(`claude`, `codex`, `gemini`)를 쓰며, 설치되지 않은 모델은 고를 수 없다. 팀 병렬 작업과 사용량 한도 표시는 Claude 에서만 된다. 세션의 이전 대화는 같은 모델일 때만 이어 간다.

## 토큰

기본은 한 세션으로 일하는 절약 모드다(낮은 노력 수준 · 요청당 $0.5 상한 · 짧은 지침 · 기록은 `docs/PROJECT.md` 한 파일). 설정에서 절약 모드를 끄거나, 큰 일을 하위 에이전트로 나눠 병렬로 돌리는 `팀 병렬 작업` 을 켤 수 있다(토큰을 더 쓴다).

## 구조

```
src/                     React 19 + TypeScript + zustand
  store.ts               섹션 · 세션 · 오늘 작업 · Claude 실행과 이벤트 처리
  lib/profiles.ts        단계 · 담당 · Claude 에게 주는 지침
  lib/bridge.ts          Tauri 명령 호출 · claude stream-json 해석 (브라우저에서는 모의 실행)
  lib/render.ts          미리보기용 마크다운 변환 · HTML 합치기
  components/            Home(섹션 화면) · NewSession · Progress · Chat · UsageBar · Settings
src-tauri/src/lib.rs     claude 실행 · 취소 · 파일 목록/읽기 · 저장 (파일/프로세스는 이 명령들로만)
```

- 데이터: `문서\ClaudeOffice\office.json`, 새 세션의 파일: `문서\ClaudeOffice\projects\<제목>\`, 연결한 폴더는 그 자리에서 쓴다.
- Claude 는 `--safe-mode --setting-sources ""` 로 돌아 사용자의 CLAUDE.md · 훅 · MCP 에 영향받지 않고, 세션 폴더에서만 일한다.

## 개발

필요: Node 24+, Rust + MSVC Build Tools, Claude Code 로그인.

```
npm install
npm run dev             # 브라우저 미리보기 (실행은 모의)
npm run tauri dev       # 실제 앱
npm run tauri build     # 설치 파일(NSIS) · exe
npm test
```
