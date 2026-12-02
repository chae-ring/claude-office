import type { Phase, ProjectKind } from '../types';

export interface Role {
  id: string;
  name: string;
  icon: string;
  duty: string;
}
export interface Template {
  title: string;
  prompt: string;
}
export interface Profile {
  label: string;
  tagline: string;
  /** 프로젝트를 만들 때 보여 주는 안내 문구 */
  ask: string;
  placeholder: string;
  /** --tools : Claude 가 쓸 수 있는 도구 (팀에 일을 나누는 Agent 포함) */
  tools: string;
  /** --allowedTools : 물어보지 않고 허용할 명령 (headless 에서는 그 밖의 것은 거절된다) */
  allowed: string;
  roles: Role[];
  /** 종류별 단계 설명 */
  phaseHint: Record<Phase, string>;
  templates: Template[];
}

const FILES = 'Read,Write,Edit,Glob,Grep,Agent';

export const LEAD: Role = { id: 'lead', name: '총괄', icon: '🧑‍💼', duty: '요청을 받아 팀에 일을 나눈다' };

export const PHASES: { id: Phase; name: string; doc: string }[] = [
  { id: 'plan', name: '기획', doc: 'docs/01-PLAN.md' },
  { id: 'design', name: '설계', doc: 'docs/02-DESIGN.md' },
  { id: 'build', name: '개발', doc: 'docs/03-BUILD.md' },
  { id: 'test', name: '테스트', doc: 'docs/04-TEST.md' },
  { id: 'maintain', name: '유지보수', doc: 'docs/05-MAINTAIN.md' },
];

export const PROFILES: Record<ProjectKind, Profile> = {
  dev: {
    label: '프로젝트 개발',
    tagline: '앱 · 사이트 · 도구를 만든다',
    ask: '어떤 프로젝트를 만들고 싶으세요?',
    placeholder: '예: 할 일을 관리하는 웹앱을 만들고 싶어요. 로그인 없이 브라우저에만 저장되면 돼요.',
    tools: `${FILES},Bash`,
    allowed: 'Bash(npm *) Bash(npx *) Bash(node *) Bash(git *) Bash(ls *) Bash(mkdir *) Bash(python *) Bash(pip *)',
    roles: [
      { id: 'planner', name: '기획자', icon: '🧭', duty: '요구사항 · 범위 · 완료 기준' },
      { id: 'designer', name: '설계자', icon: '📐', duty: '구조 · 화면 · 데이터 설계' },
      { id: 'builder', name: '개발자', icon: '💻', duty: '코드 작성 · 실행' },
      { id: 'tester', name: '테스터', icon: '🧪', duty: '실행해 보고 결함 찾기' },
      { id: 'ops', name: '운영자', icon: '🛠️', duty: '개선 · 버그 수정 · 정리' },
    ],
    phaseHint: {
      plan: '무엇을 왜 만드는지, 범위와 완료 기준을 정한다',
      design: '구조 · 화면 · 데이터를 설계한다',
      build: '설계대로 구현하고 실행해 본다',
      test: '실제로 돌려 보고 결함을 고친다',
      maintain: '써 보면서 생기는 개선 · 버그 수정을 계속한다',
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
    placeholder: '예: 매일 아침 AI 뉴스를 모아 제목·링크·요약으로 정리해 주면 좋겠어요.',
    tools: `${FILES},Bash,WebFetch,WebSearch`,
    allowed: 'Bash(node *) Bash(npm *) Bash(python *) Bash(ls *) Bash(mkdir *) WebFetch WebSearch',
    roles: [
      { id: 'planner', name: '기획자', icon: '🧭', duty: '무엇을 언제 어떻게 돌릴지 정한다' },
      { id: 'designer', name: '설계자', icon: '📐', duty: '수집 · 처리 · 출력 흐름 설계' },
      { id: 'builder', name: '개발자', icon: '💻', duty: '실행 스크립트 작성' },
      { id: 'tester', name: '테스터', icon: '🧪', duty: '한 번 돌려 결과 검증' },
      { id: 'ops', name: '운영자', icon: '🛠️', duty: '실패 대응 · 주기 · 개선' },
    ],
    phaseHint: {
      plan: '자동화할 일, 주기, 성공 기준을 정한다',
      design: '수집 → 처리 → 결과 저장 흐름을 설계한다',
      build: '실행 스크립트를 만들고 README 에 실행법을 적는다',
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
    placeholder: '예: 신규 서비스 기획서를 쓰고 싶어요. 대상은 투자자고 10쪽 안팎이에요.',
    tools: `${FILES},WebSearch`,
    allowed: 'WebSearch',
    roles: [
      { id: 'planner', name: '기획자', icon: '🧭', duty: '독자 · 목적 · 분량 정하기' },
      { id: 'designer', name: '구성가', icon: '📐', duty: '목차 · 논리 흐름 설계' },
      { id: 'builder', name: '작성자', icon: '✍️', duty: '본문 쓰기' },
      { id: 'tester', name: '검토자', icon: '🔍', duty: '사실 · 일관성 · 오탈자 검토' },
      { id: 'ops', name: '편집자', icon: '🛠️', duty: '다듬기 · 개정 관리' },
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

/** Claude 에게 주는 안내: 팀 · 단계 · 표식 규칙. 기본 시스템 프롬프트 뒤에 붙는다. */
export function buildGuide(kind: ProjectKind, imported: boolean): string {
  const p = PROFILES[kind];
  const team = p.roles.map((r) => `- ${r.name}: ${r.duty}`).join('\n');
  const phases = PHASES.map((ph) => `- ${ph.name} (${ph.id}) → ${ph.doc}: ${p.phaseHint[ph.id]}`).join('\n');
  return `당신은 "클로드 오피스"의 총괄이다. 사용자가 말한 일을 처음부터 끝까지 팀과 함께 이끈다. 모든 말은 한국어로, 짧고 쉽게 한다.

[팀]
일은 직접 다 하지 말고 팀원에게 Agent 도구로 위임한다. 위임할 때 description 을 반드시 "역할명: 할 일" 로 시작한다(예: "${p.roles[2].name}: 로그인 화면 구현"). 서로 독립적인 일은 한 번에 여러 팀원에게 동시에 맡긴다. 작은 질문이나 확인은 직접 답한다.
${team}

[진행 단계]
${imported ? '이 폴더는 이미 있던 프로젝트다. 먼저 폴더와 docs/ 를 읽어 현황을 파악하고, 어느 단계인지 판단해 요약한 뒤 그 단계부터 이어 간다.' : '새 프로젝트는 기획부터 시작한다.'}
${phases}
- 단계가 시작될 때 응답 맨 앞 줄에 [[PHASE:plan]] 처럼 현재 단계 표식을 쓴다(plan, design, build, test, maintain 중 하나).
- 각 단계의 산출물은 위 파일에 남긴다. 유지보수 단계에서는 05-MAINTAIN.md 에 변경 내역을 쌓는다.
- 단계가 끝나면 한 일을 3줄 안으로 요약하고, 다음으로 갈지 사용자에게 묻는다. 사용자가 답하기 쉽도록 응답 맨 끝 줄에 [[NEXT: 첫 제안 | 둘째 제안 | 셋째 제안]] 형태로 제안 2~3개를 쓴다(각 제안은 사용자가 그대로 보낼 한 문장).
- 기획 단계에서 필요한 정보가 부족하면 한 번에 2~4개만 질문한다. 사용자가 답하기 전에는 설계로 넘어가지 않는다.
- 사용자가 직접 요청하지 않은 단계는 건너뛰지 않되, 사용자가 "그냥 진행해"라고 하면 확인 없이 다음 단계로 간다.

[안전]
이 프로젝트 폴더 밖은 읽거나 고치지 않는다. 계정이 필요하거나 외부에 글을 올리는 일은 실행하기 전에 반드시 사용자에게 먼저 묻는다.`;
}

/** 프로젝트 첫 요청: 사용자가 쓴 "이런 프로젝트를 만들고 싶다" 를 시작 신호로 감싼다. */
export function kickoffPrompt(kind: ProjectKind, goal: string, imported: boolean): string {
  const g = goal.trim();
  if (imported)
    return `기존 프로젝트를 가져왔어. 먼저 현황을 파악해서 어떤 프로젝트인지, 어느 단계까지 와 있는지 요약해줘.${g ? `\n내가 하고 싶은 것: ${g}` : ''}\n그다음 이어서 할 일을 제안해줘.`;
  return `새 ${PROFILES[kind].label} 프로젝트를 시작할게.\n내가 만들고 싶은 것: ${g}\n기획 단계부터 시작해줘.`;
}
