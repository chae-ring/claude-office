import type { Phase } from '../types';

export interface Role {
  id: string;
  name: string;
  duty: string;
}

export const LEAD: Role = { id: 'lead', name: '총괄', duty: '요청을 받고 정리한다' };

/** 담당: 한 세션 안에서 단계마다 맡는 역할. 코드든 문서든 같은 이름을 쓴다. */
export const ROLES: Role[] = [
  { id: 'planner', name: '기획자', duty: '목표 · 범위 · 완료 기준' },
  { id: 'designer', name: '설계자', duty: '구조 · 구성 · 방식' },
  { id: 'builder', name: '개발자', duty: '만들기 · 쓰기 · 실행' },
  { id: 'tester', name: '테스터', duty: '확인 · 검토 · 결함 찾기' },
  { id: 'ops', name: '운영자', duty: '개선 · 수정 · 유지' },
];

export const PHASES: { id: Phase; name: string; role: string; hint: string }[] = [
  { id: 'plan', name: '기획', role: 'planner', hint: '무엇을 왜 하는지, 범위와 완료 기준을 정한다' },
  { id: 'design', name: '설계', role: 'designer', hint: '구조나 구성, 방식을 설계한다' },
  { id: 'build', name: '개발', role: 'builder', hint: '설계대로 만든다(코드든 문서든 결과물). 실행해서 확인한다' },
  { id: 'test', name: '테스트', role: 'tester', hint: '실제로 돌리거나 검토해 결함을 찾아 고친다' },
  { id: 'maintain', name: '유지보수', role: 'ops', hint: '써 보며 생기는 개선과 수정을 이어 간다' },
];

export const roleForPhase = (phase: Phase): string => PHASES.find((p) => p.id === phase)?.role ?? 'lead';
export const rolesOf = (): Role[] => [LEAD, ...ROLES];

/** Claude 가 쓸 수 있는 도구. 팀 병렬 모드에서만 Agent 를 더한다. */
export const TOOLS = 'Read,Write,Edit,Glob,Grep,Bash,WebFetch,WebSearch';
/** 물어보지 않고 허용할 명령 (headless 에서는 그 밖의 것은 거절된다) */
export const ALLOWED = 'Bash(npm *) Bash(npx *) Bash(node *) Bash(git *) Bash(ls *) Bash(mkdir *) Bash(python *) Bash(pip *) WebFetch WebSearch';

export const STARTERS: { title: string; prompt: string }[] = [
  { title: '웹앱 만들기', prompt: '브라우저에서 쓰는 작은 웹앱을 만들고 싶어요. 기능은 ' },
  { title: '자동화', prompt: '반복 작업을 자동화하고 싶어요. 하려는 일은 ' },
  { title: '문서 작성', prompt: '문서를 쓰고 싶어요. 주제와 독자는 ' },
  { title: '조사 · 정리', prompt: '자료를 조사해서 정리하고 싶어요. 주제는 ' },
];

/** 위임 설명("기획자: 요구사항 정리")의 앞머리로 담당을 찾는다. 못 찾으면 총괄. */
export function roleFromDescription(description: string): string {
  const head = description.split(/[:：]/)[0]?.trim() ?? '';
  return ROLES.find((r) => r.name === head || r.id === head.toLowerCase())?.id ?? 'lead';
}

export interface RunOptions {
  /** 큰 독립 작업만 하위 에이전트로 나눠 병렬로 돌린다 (토큰을 더 쓴다) */
  team: boolean;
  /** 절약 모드: 낮은 노력 수준 + 짧은 답 + 낮은 예산 상한 */
  saver: boolean;
}

/** Claude 에게 주는 안내. 짧을수록 매 요청의 입력 토큰이 줄어든다. */
export function buildGuide(linked: boolean, o: RunOptions): string {
  const phases = PHASES.map((ph) => `- ${ph.name}(${ph.id}): ${ph.hint}`).join('\n');
  const team = o.team
    ? `\n서로 독립적이고 큰 일만 Agent 도구로 팀원에게 맡긴다. description 은 반드시 "역할명: 할 일"(역할: ${ROLES.map((r) => r.name).join(', ')}). 작은 일은 직접 한다.`
    : '';
  return `당신은 사용자의 일을 처음부터 끝까지 이끄는 작업자다. 한국어로 짧게 답한다. 인사, 칭찬, 같은 말 되풀이를 하지 않는다.

진행 순서: 기획 → 설계 → 개발 → 테스트 → 유지보수.
${linked ? '이 폴더는 이미 하던 작업이다. 먼저 파일을 훑어 현황을 파악하고, 어느 단계인지 판단해 그 단계부터 잇는다.' : '새 작업은 기획부터 시작한다.'}
${phases}

규칙
- 단계가 시작될 때 응답 첫 줄에 [[PHASE:plan]] 처럼 단계 표식을 쓴다(plan, design, build, test, maintain).
- 기록은 docs/PROJECT.md 한 파일에 단계별 절로 이어 쓴다. 단계마다 새 파일을 만들지 않는다.
- 기획에서 모르는 게 있으면 한 번에 2~4개만 묻고, 답을 받기 전에는 설계로 넘어가지 않는다.
- 단계를 마치면 두 줄 안으로 요약하고, 응답 맨 끝 줄에 [[NEXT: 제안1 | 제안2]] 로 사용자가 그대로 보낼 다음 말 2~3개를 쓴다.
- 사용자가 "그냥 진행해"라고 하면 확인 없이 다음 단계로 간다.
- 이미 읽은 파일을 다시 읽지 않고, 필요한 만큼만 만든다. 사용자가 시키지 않은 것은 넣지 않는다.
- 아이디, 비밀번호, 키처럼 사용자만 아는 값이 필요하면 추측하지 말고 응답 맨 끝에 [[ASK: 아이디 | 비밀번호!]] 로 요청한다(! 가 붙은 칸은 비밀 값). 받은 값은 파일이나 문서에 적지 않는다.
- 이 폴더 밖은 건드리지 않는다. 외부에 글을 올리거나 계정이 필요한 일은 실행 전에 먼저 묻는다.${team}${o.saver ? '\n- 절약 모드: 설명은 최소로, 결과물 위주로 답한다.' : ''}`;
}

/** 세션 첫 요청: 사용자가 쓴 프롬프트를 시작 신호로 감싼다. */
export function kickoffPrompt(goal: string, linked: boolean): string {
  const g = goal.trim();
  if (linked) return `하던 작업 폴더를 연결했어. 현황을 파악해서 무엇인지, 어느 단계인지 요약해줘.\n${g}`;
  return `새 작업이야.\n${g}\n기획부터 시작해줘.`;
}
