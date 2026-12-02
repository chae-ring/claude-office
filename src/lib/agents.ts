import type { ChatRequest } from './bridge';
import { describeTool } from './tools';

type Ev = Record<string, any>;

/** codex 는 명령을 PowerShell 로 감싸 보여 주므로 안쪽 명령만 꺼낸다. */
export function innerCommand(c: string): string {
  return c
    .replace(/^"?[^"]*powershell(\.exe)?"?\s+-Command\s+/i, '')
    .replace(/^(["'])([\s\S]*)\1$/, '$2');
}

/** codex exec --json: thread.started · item.started/completed · turn.completed. 에러 문자열을 돌려주면 실패. */
export function handleCodex(ev: Ev, req: ChatRequest): string | undefined {
  const item = ev.item as Ev | undefined;
  switch (ev.type) {
    case 'thread.started':
      if (typeof ev.thread_id === 'string') req.onSession?.(ev.thread_id);
      return;
    case 'item.completed':
      if (item?.type === 'agent_message' && String(item.text ?? '').trim()) req.onText?.(String(item.text));
      if (item?.type === 'file_change') {
        for (const c of item.changes ?? []) req.onTool?.(describeTool(c.kind === 'add' ? 'Write' : 'Edit', { file_path: c.path }));
      }
      return;
    case 'item.started':
      if (item?.type === 'command_execution') req.onTool?.(describeTool('Bash', { command: innerCommand(String(item.command ?? '')) }));
      if (item?.type === 'web_search') req.onTool?.(describeTool('WebSearch', { query: item.query }));
      return;
    case 'turn.completed': {
      const u = ev.usage ?? {};
      const cached = u.cached_input_tokens ?? 0;
      req.onUsage?.({ inputTokens: Math.max(0, (u.input_tokens ?? 0) - cached), outputTokens: u.output_tokens ?? 0, cacheTokens: cached, costUsd: 0 });
      return;
    }
    case 'turn.failed': return String(ev.error?.message ?? 'Codex 실행 오류');
    case 'error': return String(ev.message ?? 'Codex 실행 오류');
  }
}

const GEMINI_TOOLS: Record<string, string> = {
  run_shell_command: 'Bash', write_file: 'Write', replace: 'Edit', read_file: 'Read', read_many_files: 'Read',
  list_directory: 'Glob', glob: 'Glob', search_file_content: 'Grep', google_web_search: 'WebSearch', web_fetch: 'WebFetch',
};

/** gemini stream-json: init · message(조각) · tool_use · result. 조각은 모아 두었다가 한 번에 보낸다. */
const geminiText = new Map<string, string>();
function flushGemini(req: ChatRequest) {
  const t = geminiText.get(req.runId);
  geminiText.delete(req.runId);
  if (t?.trim()) req.onText?.(t);
}
export function handleGemini(ev: Ev, req: ChatRequest): string | undefined {
  switch (ev.type) {
    case 'init':
      if (typeof ev.session_id === 'string') req.onSession?.(ev.session_id);
      return;
    case 'message':
      if (ev.role === 'assistant') geminiText.set(req.runId, (geminiText.get(req.runId) ?? '') + String(ev.content ?? ''));
      return;
    case 'tool_use': {
      flushGemini(req);
      const p = (ev.parameters ?? {}) as Record<string, unknown>;
      const name = GEMINI_TOOLS[String(ev.tool_name)] ?? String(ev.tool_name ?? '');
      req.onTool?.(describeTool(name, { file_path: p.file_path ?? p.absolute_path ?? p.path, command: p.command, pattern: p.pattern ?? p.dir_path, query: p.query, url: p.url }));
      return;
    }
    case 'error': return String(ev.message ?? 'Gemini 실행 오류');
    case 'result': {
      flushGemini(req);
      const st = ev.stats ?? {};
      const cached = st.cached ?? 0;
      req.onUsage?.({ inputTokens: Math.max(0, (st.input_tokens ?? st.input ?? 0) - cached), outputTokens: st.output_tokens ?? 0, cacheTokens: cached, costUsd: 0 });
      return ev.status && ev.status !== 'success' ? String(ev.error?.message ?? 'Gemini 실행 오류') : undefined;
    }
  }
}
