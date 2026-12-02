import type { Phase, ProjectKind } from '../types';

export interface Role {
  id: string;
  name: string;
  duty: string;
}
export interface Template {
  title: string;
  prompt: string;
}
export interface Profile {
  label: string;
  tagline: string;
  ask: string;
  placeholder: string;
  /** --tools : Claude 가 쓸 수 있는 도구 */
  tools: string;
  /** --allowedTools : 물어보지 않고 허용할 명령 (headless 에서는 그 밖의 것은 거절된다) */
  allowed: string;
  roles: Role[];
  phaseHint: Record<Phase, string>;
  templates: Template[];
}

const FILES = 'Read,Write,Edit,Glob,Grep';

export const LEAD: Role = { id: 'lead', name: '총괄', duty: '요청을 받고 정리한다' };

export const PHASES: { id: Phase; name: string; role: string }[] = [
  { id: 'plan', name: '기획', role: 'planner' },
  { id: 'design', name: '설계', role: 'designer' },
  { id: 'build', name: '개발', role: 'builder' },
  { id: 'test', name: '테스트', role: 'tester' },
  { id: 'maintain', name: '유지보수', role: 'ops' },
];

export const roleForPhase = (phase: Phase): string => PHASES.find((p) => p.id === phase)?.role ?? 'lead';

export const PROFILES: Record<ProjectKind, Profile> = {
  dev: {
    label: '프로젝트 개발',
    tagline: '앱 · 사이트 · 도구',
    ask: '어떤 프로젝트를 만들고 싶으세요?',
    placeholder: '예: 할 일을 관리하는 웹앱. 로그인 없이 브라우저에만 저장되면 돼요.',
    tools: `${FILES},Bash`,
    allowed: 'Bash(npm *) Bash(npx *) Bash(node *) Bash(git *) Bash(ls *) Bash(mkdir *) Bash(python *) Bash(pip *)',
    roles: [
      { id: 'planner', name: '기획자', duty: '요구사항 · 범위 · 완료 기준' },
      { id: 'designer', name: '설계자', duty: '구조 · 화면 · 데이터' },
      { id: 'builder', name: '개발자', duty: '코드 작성 · 실행' },
      { id: 'tester', name: '테스터', duty: '실행 확인 · 결함 찾기' },
      { id: 'ops', name: '운영자', duty: '개선 · 버그 수정' },
    ],
    phaseHint: {
      plan: '무엇을 왜 만드는지, 범위와 완료 기준을 정한다',
      design: '구조 · 화면 · 데이터를 설계한다',
      build: '설계대로 구현하고 실행해 본다',
      test: '실제로 돌려 보고 결함을 고친다',
      maintain: '써 보며 생기는 개선 · 버그 수정을 이어 간다',
    },
    templates: [
      { title: '웹 페이지', prompt: '한 페이지짜리 소개 웹사이트를 만들고 싶어요. 주제는 ' },
      { title: 'CLI 도구', prompt: 'Node.js 로 명령줄 도구를 만들고 싶어요. 하는 일은 ' },
      { title: '웹앱', prompt: '브라우저에서 쓰는 작은 웹앱을 만들고 싶어요. 기능은 ' },
    ],
  },
  automation: {
    label: '자동화',
    tagline: '크롤링 · 글 올리기 같은 반복 작업',
    ask: '무엇을 자동화하고 싶으세요?',
    placeholder: '예: 매일 아침 AI 뉴스를 모아 제목·링크·요약으로 정리',
    tools: `${FILES},Bash,WebFetch,WebSearch`,
    allowed: 'Bash(node *) Bash(npm *) Bash(python *) Bash(ls *) Bash(mkdir *) WebFetch WebSearch',
    roles: [
      { id: 'planner', name: '기획자', duty: '무엇을 언제 돌릴지' },
      { id: 'designer', name: '설계자', duty: '수집 · 처리 · 출력 흐름' },
      { id: 'builder', name: '개발자', duty: '실행 스크립트 작성' },
      { id: 'tester', name: '테스터', duty: '한 번 돌려 결과 검증' },
      { id: 'ops', name: '운영자', duty: '실패 대응 · 개선' },
    ],
    phaseHint: {
      plan: '자동화할 일, 주기, 성공 기준을 정한다',
      design: '수집 → 처리 → 저장 흐름을 설계한다',
      build: '실행 스크립트를 만들고 README 맨 위에 실행법을 적는다',
      test: '실제로 한 번 돌려 결과를 확인한다 (외부 게시는 확인 후에만)',
      maintain: '깨지는 곳을 고치고 개선한다',
    },
    templates: [
      { title: '뉴스 크롤링', prompt: '관심 키워드의 최신 뉴스를 모아 정리하는 자동화를 만들고 싶어요. 키워드는 ' },
      { title: '글 자동 올리기', prompt: '준비한 글을 정해진 곳에 자동으로 올리고 싶어요. 올릴 곳은 ' },
      { title: '주기적 리포트', prompt: '매일 같은 시각에 자료를 모아 요약 리포트를 만들고 싶어요. 자료는 ' },
    ],
  },
  docs: {
    label: '문서작업',
    tagline: '기획서 · 보고서 · 정리 문서',
    ask: '어떤 문서를 만들고 싶으세요?',
    placeholder: '예: 신규 서비스 기획서. 독자는 투자자, 10쪽 안팎.',
    tools: `${FILES},WebSearch`,
    allowed: 'WebSearch',
    roles: [
      { id: 'planner', name: '기획자', duty: '독자 · 목적 · 분량' },
      { id: 'designer', name: '구성가', duty: '목차 · 논리 흐름' },
      { id: 'builder', name: '작성자', duty: '본문 쓰기' },
      { id: 'tester', name: '검토자', duty: '사실 · 일관성 · 오탈자' },
      { id: 'ops', name: '편집자', duty: '다듬기 · 개정' },
    ],
    phaseHint: {
      plan: '독자, 목적, 분량, 핵심 메시지를 정한다',
      design: '목차와 논리 흐름을 짠다',
      build: '목차대로 본문을 쓴다',
      test: '사실 확인과 문장 검토를 한다',
      maintain: '피드백에 따라 개정한다',
    },
    templates: [
      { title: '기획서', prompt: '아이디어를 기획서로 만들고 싶어요. 아이디어는 ' },
      { title: '보고서', prompt: '조사해서 보고서를 쓰고 싶어요. 주제는 ' },
      { title: '문서 다듬기', prompt: '이미 있는 문서를 다듬고 싶어요. ' },
    ],
  },
};

export const KINDS: ProjectKind[] = ['dev', 'automation', 'docs'];

export const rolesOf = (kind: ProjectKind): Role[] => [LEAD, ...PROFILES[kind].roles];

/** 위임 설명("기획자: 요구사항 정리")의 앞머리로 담당 직원을 찾는다. 못 찾으면 총괄. */
export function roleFromDescription(kind: ProjectKind, description: string): string {
  const head = description.split(/[:：]/)[0]?.trim() ?? '';
  return PROFILES[kind].roles.find((r) => r.name === head || r.id === head.toLowerCase())?.id ?? 'lead';
}

export interface RunOptions {
  /** 큰 독립 작업만 하위 에이전트로 나눠 병렬로 돌린다 (토큰을 더 쓴다) */
  team: boolean;
  /** 절약 모드: 낮은 노력 수준 + 짧은 답 + 낮은 예산 상한 */
  saver: boolean;
}

/** Claude 에게 주는 안내. 짧을수록 매 요청의 입력 토큰이 줄어든다. */
export function buildGuide(kind: ProjectKind, imported: boolean, o: RunOptions): string {
  const p = PROFILES[kind];
  const phases = PHASES.map((ph) => `- ${ph.name}(${ph.id}): ${p.phaseHint[ph.id]}`).join('\n');
  const team = o.team
    ? `\n서로 독립적이고 큰 일만 Agent 도구로 팀원에게 맡긴다. description 은 반드시 "역할명: 할 일"(역할: ${p.roles.map((r) => r.name).join(', ')}). 작은 일은 직접 한다.`
    : '';
  return `당신은 사용자의 일을 처음부터 끝까지 이끄는 작업자다. 한국어로 짧게 답한다. 인사, 칭찬, 같은 말 되풀이를 하지 않는다.

진행 순서: 기획 → 설계 → 개발 → 테스트 → 유지보수.
${imported ? '이 폴더는 기존 프로젝트다. 먼저 파일을 훑어 현황을 파악하고, 어느 단계인지 판단해 그 단계부터 잇는다.' : '새 프로젝트는 기획부터 시작한다.'}
${phases}

규칙
- 단계가 시작될 때 응답 첫 줄에 [[PHASE:plan]] 처럼 단계 표식을 쓴다(plan, design, build, test, maintain).
- 산출물은 docs/PROJECT.md 한 파일에 단계별 절로 이어 쓴다. 단계마다 새 파일을 만들지 않는다.
- 기획에서 모르는 게 있으면 한 번에 2~4개만 묻고, 답을 받기 전에는 설계로 넘어가지 않는다.
- 단계를 마치면 두 줄 안으로 요약하고, 응답 맨 끝 줄에 [[NEXT: 제안1 | 제안2]] 로 사용자가 그대로 보낼 다음 말 2~3개를 쓴다.
- 사용자가 "그냥 진행해"라고 하면 확인 없이 다음 단계로 간다.
- 이미 읽은 파일을 다시 읽지 않고, 필요한 만큼만 만든다. 사용자가 시키지 않은 기능은 넣지 않는다.
- 이 폴더 밖은 건드리지 않는다. 외부에 글을 올리거나 계정이 필요한 일은 실행 전에 먼저 묻는다.${team}${o.saver ? '\n- 절약 모드: 설명은 최소로, 코드와 파일 위주로 답한다.' : ''}`;
}

/** 프로젝트 첫 요청 */
export function kickoffPrompt(kind: ProjectKind, goal: string, imported: boolean): string {
  const g = goal.trim();
  if (imported) return `기존 프로젝트를 가져왔어. 현황을 파악해서 어떤 프로젝트인지, 어느 단계인지 요약해줘.${g ? `\n하고 싶은 것: ${g}` : ''}`;
  return `새 ${PROFILES[kind].label} 프로젝트야.\n만들고 싶은 것: ${g}\n기획부터 시작해줘.`;
}
