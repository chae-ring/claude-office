import type { OfficeData, RateLimit } from '../types';

/** Tauri 안에서 도는지. 아니면(브라우저 `npm run dev`) 미리보기용 모의 실행기를 쓴다. */
export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface RunUsage {
  inputTokens: number;
  outputTokens: number;
  cacheTokens: number;
  costUsd: number;
}
export interface ToolUse {
  tool: string;
  label: string;
  detail?: string;
  /** 하위 에이전트(직원)가 한 일이면 그 위임의 tool_use id */
  parent?: string;
}
export interface ChatRequest {
  runId: string;
  prompt: string;
  /** 프로젝트 폴더 (데이터 폴더 기준 상대 경로) */
  project: string;
  tools: string;
  allowed: string;
  guide: string;
  resume?: string;
  effort: string;
  maxBudget: number;
  signal?: AbortSignal;
  onSession?: (id: string) => void;
  onText?: (text: string) => void;
  onTool?: (t: ToolUse) => void;
  /** 총괄이 팀원에게 일을 맡김 (description 은 "역할명: 할 일") */
  onDelegate?: (d: { id: string; description: string }) => void;
  /** 팀원이 일을 끝냄 */
  onDelegateDone?: (id: string) => void;
  onUsage?: (u: RunUsage) => void;
  onRateLimit?: (l: RateLimit) => void;
}
export interface FileEntry {
  path: string;
  is_dir: boolean;
  size: number;
}
export interface ClaudeStatus {
  installed: boolean;
  version: string;
}

const LS_KEY = 'claude-office/state-v2';

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

export async function claudeStatus(): Promise<ClaudeStatus> {
  if (!inTauri) return { installed: false, version: '브라우저 미리보기' };
  return call('claude_status');
}
export async function loadData(): Promise<OfficeData | null> {
  const raw = inTauri ? await call<string | null>('load_state') : localStorage.getItem(LS_KEY);
  if (!raw) return null;
  const d = JSON.parse(raw) as { version?: number };
  return d.version === 2 ? (d as OfficeData) : null; // v1(층·부서 구조)은 읽지 않고 새로 시작한다
}
export async function saveData(data: OfficeData): Promise<void> {
  const raw = JSON.stringify(data);
  if (!inTauri) return localStorage.setItem(LS_KEY, raw);
  await call('save_state', { json: raw });
}
export async function ensureProjectDir(project: string): Promise<void> {
  if (inTauri) await call('ensure_project_dir', { project });
}
export async function listFiles(project: string): Promise<FileEntry[]> {
  if (!inTauri) return (await import('./mock')).mockFiles();
  return call('list_files', { project });
}
export async function readText(project: string, path: string): Promise<string> {
  if (!inTauri) return (await import('./mock')).mockRead(path);
  return call('read_text', { project, path });
}
/** 기존 프로젝트 폴더 고르기. 취소하면 null. */
export async function pickFolder(): Promise<string | null> {
  if (!inTauri) return window.prompt('가져올 폴더 경로') || null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const r = await open({ directory: true, multiple: false, title: '가져올 프로젝트 폴더' });
  return typeof r === 'string' ? r : null;
}
export async function openPath(project?: string): Promise<void> {
  if (inTauri) await call('open_path', { project: project ?? null });
}

const base = (p: unknown) => String(p ?? '').split(/[\\/]/).pop() ?? '';
const clip = (s: unknown, n = 140) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n);

export function describeTool(name: string, input: Record<string, unknown>): ToolUse {
  switch (name) {
    case 'Write': return { tool: name, label: `${base(input.file_path)} 만들기`, detail: String(input.file_path ?? '') };
    case 'Edit': return { tool: name, label: `${base(input.file_path)} 고치기`, detail: String(input.file_path ?? '') };
    case 'Read': return { tool: name, label: `${base(input.file_path)} 읽기` };
    case 'Glob': case 'Grep': return { tool: name, label: `파일 찾기: ${clip(input.pattern, 60)}` };
    case 'Bash': return { tool: name, label: `실행: ${clip(input.command, 80)}`, detail: String(input.command ?? '') };
    case 'WebFetch': return { tool: name, label: `웹 읽기: ${clip(input.url, 80)}` };
    case 'WebSearch': return { tool: name, label: `웹 검색: ${clip(input.query, 80)}` };
    default: return { tool: name, label: name };
  }
}

/** claude stream-json 한 줄을 해석해 콜백으로 나눠 준다. 에러 문자열을 돌려주면 이번 턴이 실패한 것. */
export function handleLine(line: string, req: ChatRequest): string | undefined {
  let ev: Record<string, any>;
  try { ev = JSON.parse(line); } catch { return; }
  if (typeof ev.session_id === 'string') req.onSession?.(ev.session_id);
  switch (ev.type) {
    case 'assistant': {
      const parent: string | undefined = ev.parent_tool_use_id || undefined;
      for (const part of ev.message?.content ?? []) {
        if (part.type === 'text' && part.text?.trim() && !parent) req.onText?.(part.text); // 팀원의 혼잣말은 대화에 싣지 않는다
        if (part.type === 'tool_use') {
          if (part.name === 'Agent' || part.name === 'Task') req.onDelegate?.({ id: part.id, description: String(part.input?.description ?? '') });
          else req.onTool?.({ ...describeTool(part.name, part.input ?? {}), parent });
        }
      }
      return;
    }
    case 'system':
      if (ev.subtype === 'task_notification' && typeof ev.tool_use_id === 'string') req.onDelegateDone?.(ev.tool_use_id);
      return;
    case 'rate_limit_event': {
      const wins = ev.rate_limit_info?.unifiedWindows as Record<string, any> | undefined;
      for (const [kind, w] of Object.entries(wins ?? {}))
        req.onRateLimit?.({ kind, status: String(w.status ?? ''), resetsAt: w.resetsAt, utilization: typeof w.utilization === 'number' ? w.utilization : undefined });
      return;
    }
    case 'result': {
      const u = ev.usage ?? {};
      req.onUsage?.({
        inputTokens: u.input_tokens ?? 0,
        outputTokens: u.output_tokens ?? 0,
        cacheTokens: (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
        costUsd: typeof ev.total_cost_usd === 'number' ? ev.total_cost_usd : 0,
      });
      return ev.is_error ? String(ev.result ?? 'Claude 실행 오류') : undefined;
    }
  }
}

/** 대화 한 턴. 끝나면 resolve, 실패 · 중지면 throw. */
export async function runChat(req: ChatRequest): Promise<void> {
  if (!inTauri) return (await import('./mock')).mockChat(req);
  const { invoke, Channel } = await import('@tauri-apps/api/core');
  let failure: string | undefined;
  const channel = new Channel<string>();
  channel.onmessage = (line) => { failure = handleLine(line, req) ?? failure; };
  const abort = () => void invoke('cancel_claude', { runId: req.runId });
  req.signal?.addEventListener('abort', abort, { once: true });
  try {
    await invoke('run_claude', {
      runId: req.runId, prompt: req.prompt, project: req.project, tools: req.tools,
      allowed: req.allowed, appendPrompt: req.guide, resume: req.resume ?? null, effort: req.effort, maxBudget: req.maxBudget, onLine: channel,
    });
  } finally {
    req.signal?.removeEventListener('abort', abort);
  }
  if (req.signal?.aborted) throw new Error('사용자가 작업을 중지했습니다.');
  if (failure) throw new Error(failure);
}
