import type { ChatRequest, FileEntry } from './bridge';

/** 브라우저 미리보기용: Claude 를 부르지 않고 그럴듯한 진행과 사용량을 만든다. */
export async function mockChat(req: ChatRequest): Promise<void> {
  const wait = (ms: number) =>
    new Promise<void>((res, rej) => {
      const t = setTimeout(res, ms);
      req.signal?.addEventListener('abort', () => (clearTimeout(t), rej(new Error('사용자가 작업을 중지했습니다.'))), { once: true });
    });
  req.onSession?.('mock-session');
  req.onText?.('(미리보기) 요청을 확인했어요. 계획을 세워 진행할게요.');
  await wait(600);
  req.onTool?.({ tool: 'Write', label: 'README.md 만들기' });
  await wait(600);
  req.onTool?.({ tool: 'Bash', label: '실행: node run.mjs' });
  await wait(600);
  req.onRateLimit?.({ kind: 'five_hour', status: 'allowed', utilization: 0.11 });
  req.onRateLimit?.({ kind: 'seven_day', status: 'allowed', utilization: 0.05 });
  req.onUsage?.({ inputTokens: 1200, outputTokens: 340, cacheTokens: 800, costUsd: 0.012 });
  req.onText?.('끝났어요. 실제 실행은 Tauri 앱에서 됩니다.');
}
export const mockFiles = async (): Promise<FileEntry[]> => [
  { path: 'README.md', is_dir: false, size: 120 },
  { path: 'output', is_dir: true, size: 0 },
  { path: 'output/news.md', is_dir: false, size: 800 },
];
export const mockRead = async (p: string) => `# ${p}\n\n(미리보기 모의 내용)`;
