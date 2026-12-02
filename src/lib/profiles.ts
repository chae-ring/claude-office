import type { ProjectKind } from '../types';

export interface Template {
  title: string;
  prompt: string;
}
export interface Profile {
  label: string;
  tagline: string;
  /** --tools : Claude 가 쓸 수 있는 도구 */
  tools: string;
  /** --allowedTools : 물어보지 않고 허용할 명령 (headless 에서는 그 밖의 것은 거절된다) */
  allowed: string;
  /** 기본 시스템 프롬프트 뒤에 붙는 안내 */
  guide: string;
  templates: Template[];
}

const FILES = 'Read,Write,Edit,Glob,Grep';

export const PROFILES: Record<ProjectKind, Profile> = {
  dev: {
    label: '프로젝트 개발',
    tagline: '앱 · 사이트 · 도구를 만든다',
    tools: `${FILES},Bash`,
    allowed: 'Bash(npm *) Bash(npx *) Bash(node *) Bash(git *) Bash(ls *) Bash(mkdir *) Bash(python *) Bash(pip *)',
    guide:
      '당신은 이 프로젝트 폴더에서 소프트웨어를 만드는 개발자다. 먼저 짧은 계획(단계 목록)을 세우고, 단계마다 파일을 만들거나 고치고, 실행해서 확인한다. 한 단계가 끝날 때마다 한 줄로 알린다. 폴더 밖은 건드리지 않는다.',
    templates: [
      { title: '웹 페이지', prompt: '한 페이지짜리 소개 웹사이트를 HTML/CSS/JS 로 만들어줘. 주제는 내가 정해 주는 대로.' },
      { title: 'CLI 도구', prompt: 'Node.js 로 간단한 명령줄 도구를 만들어줘. 무엇을 하는 도구인지는 내가 말할게.' },
      { title: '기존 코드 정리', prompt: '이 폴더의 코드를 읽고 구조를 설명한 뒤, 개선할 점을 우선순위로 제안해줘.' },
    ],
  },
  automation: {
    label: '자동화',
    tagline: '크롤링 · 글 올리기 같은 반복 작업',
    tools: `${FILES},Bash,WebFetch,WebSearch`,
    allowed: 'Bash(node *) Bash(npm *) Bash(python *) Bash(ls *) Bash(mkdir *) WebFetch WebSearch',
    guide:
      '당신은 반복 작업을 자동화하는 엔지니어다. 작업을 "한 번 실행하면 끝나는 스크립트"로 만들어 이 폴더에 저장하고(예: run.mjs), 실행해서 결과를 output/ 폴더에 남긴다. 사용자가 다시 돌릴 수 있게 실행 방법을 README.md 맨 위에 적는다. 외부에 글을 올리거나 계정이 필요한 일은 실제로 실행하지 말고, 필요한 값(토큰 등)과 절차를 먼저 사용자에게 물어본다.',
    templates: [
      { title: '뉴스 크롤링', prompt: '관심 키워드의 최신 뉴스를 모아 제목·링크·요약을 output/news.md 로 정리하는 자동화를 만들어줘. 키워드는 내가 말할게.' },
      { title: '글 자동 올리기', prompt: '준비된 글을 정해진 곳(블로그/SNS)에 올리는 자동화를 설계해줘. 어디에 올릴지는 내가 말할게. 실제 게시 전에 반드시 확인을 받아.' },
      { title: '주기적 리포트', prompt: '매일 같은 시각에 자료를 모아 요약 리포트를 만드는 스크립트를 만들어줘.' },
    ],
  },
  docs: {
    label: '문서작업',
    tagline: '기획서 · 보고서 · 정리 문서',
    tools: `${FILES},WebSearch`,
    allowed: 'WebSearch',
    guide:
      '당신은 문서를 쓰고 다듬는 편집자다. 먼저 목차를 제안하고, 확정되면 마크다운 파일(.md)로 이 폴더에 쓴다. 사실은 근거가 있을 때만 쓰고, 추측은 추측이라고 표시한다. 수정 요청이 오면 파일을 직접 고친다.',
    templates: [
      { title: '기획서', prompt: '아이디어를 실행 가능한 기획서로 정리해줘. 아이디어는 내가 말할게.' },
      { title: '보고서', prompt: '주제에 대해 조사해서 핵심 결론이 먼저 나오는 보고서를 써줘.' },
      { title: '문서 다듬기', prompt: '이 폴더의 문서를 읽고 문장을 매끄럽게, 구조를 명확하게 고쳐줘.' },
    ],
  },
};

export const KINDS: ProjectKind[] = ['dev', 'automation', 'docs'];
