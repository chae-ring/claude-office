import type { ChatRequest, FileEntry } from './bridge';

/** 브라우저 미리보기용: Claude 를 부르지 않고 팀이 일하는 모습과 사용량을 흉내 낸다. */
export async function mockChat(req: ChatRequest): Promise<void> {
  const wait = (ms: number) =>
    new Promise<void>((res, rej) => {
      const t = setTimeout(res, ms);
      req.signal?.addEventListener('abort', () => (clearTimeout(t), rej(new Error('사용자가 작업을 중지했습니다.'))), { once: true });
    });
  req.onSession?.('mock-session');
  if (/로그인|계정/.test(req.prompt)) {
    req.onText?.('[[PHASE:plan]]\n(미리보기) 로그인 정보가 필요해요.\n[[ASK: 아이디 | 비밀번호!]]');
    return;
  }
  req.onText?.('[[PHASE:plan]]\n(미리보기) 기획부터 시작할게요. 팀에 일을 나눌게요.');
  await wait(500);
  req.onDelegate?.({ id: 'a1', description: '기획자: 요구사항 정리' });
  req.onDelegate?.({ id: 'a2', description: '설계자: 구조 초안' });
  await wait(600);
  req.onTool?.({ tool: 'Write', label: '01-PLAN.md 만들기', parent: 'a1' });
  req.onTool?.({ tool: 'Read', label: 'README.md 읽기', parent: 'a2' });
  await wait(700);
  req.onTool?.({ tool: 'Write', label: '02-DESIGN.md 만들기', parent: 'a2' });
  req.onDelegateDone?.('a1');
  await wait(500);
  req.onDelegateDone?.('a2');
  req.onRateLimit?.({ kind: 'five_hour', status: 'allowed', utilization: 0.11 });
  req.onRateLimit?.({ kind: 'seven_day', status: 'allowed', utilization: 0.05 });
  req.onUsage?.({ inputTokens: 1200, outputTokens: 340, cacheTokens: 800, costUsd: 0.012 });
  req.onText?.('기획을 마쳤어요. 다음으로 설계를 진행할까요?\n[[NEXT: 설계로 넘어가줘 | 기획을 더 다듬어줘]]');
}
export const mockFiles = async (): Promise<FileEntry[]> => [
  { path: 'docs', is_dir: true, size: 0, modified: 100 },
  { path: 'docs/01-PLAN.md', is_dir: false, size: 600, modified: 100 },
  { path: 'docs/02-DESIGN.md', is_dir: false, size: 800, modified: 100 },
  { path: 'output', is_dir: true, size: 0, modified: 300 },
  { path: 'output/velog-post.md', is_dir: false, size: 900, modified: 300 },
  { path: 'output/live.png', is_dir: false, size: 4000, modified: 500 },
];
export const mockRead = async (p: string) =>
  p.startsWith('output/') ? '# 자동 작성한 글\n\n게시: https://velog.io/@me/example-post\n\n오늘 정리한 내용입니다.\n\n- 첫째 항목\n- 둘째 항목' : `# ${p}\n\n(미리보기 모의 내용)`;
