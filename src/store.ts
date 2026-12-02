import { create } from 'zustand';
import type { Activity, OfficeData, Project, ProjectKind, RateLimit } from './types';
import { claudeStatus, ensureProjectDir, loadData, runChat, saveData, type ClaudeStatus } from './lib/bridge';
import { PROFILES } from './lib/profiles';

export const uid = (p: string) => `${p}_${crypto.randomUUID()}`;
const now = () => new Date().toISOString();
const slug = (s: string) => s.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'project';

interface Store {
  ready: boolean;
  data: OfficeData;
  claude: ClaudeStatus | null;
  rateLimits: Record<string, RateLimit>;
  /** 지금 도는 프로젝트 id 들 (프로젝트마다 한 번에 하나) */
  running: string[];
  session: { tokens: number; costUsd: number; runs: number };
  init: () => Promise<void>;
  createProject: (kind: ProjectKind, name: string, goal: string) => Promise<Project>;
  deleteProject: (id: string) => void;
  send: (projectId: string, text: string) => Promise<void>;
  stop: (projectId: string) => void;
}

const controllers = new Map<string, AbortController>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<Store>((set, get) => {
  const commit = (fn: (d: OfficeData) => void) => {
    const next = structuredClone(get().data);
    fn(next);
    set({ data: next });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void saveData(get().data), 300);
  };
  const patch = (id: string, fn: (p: Project) => void) =>
    commit((d) => {
      const p = d.projects.find((x) => x.id === id);
      if (p) { fn(p); p.updatedAt = now(); }
    });
  const act = (id: string, a: Omit<Activity, 'id' | 'at'>) =>
    patch(id, (p) => { p.activity.push({ ...a, id: uid('act'), at: now() }); if (p.activity.length > 300) p.activity.splice(0, p.activity.length - 300); });

  return {
    ready: false,
    data: { version: 2, projects: [], usage: { inputTokens: 0, outputTokens: 0, cacheTokens: 0, costUsd: 0, runs: 0 } },
    claude: null,
    rateLimits: {},
    running: [],
    session: { tokens: 0, costUsd: 0, runs: 0 },

    async init() {
      const [saved, claude] = await Promise.all([loadData().catch(() => null), claudeStatus().catch(() => ({ installed: false, version: '' }))]);
      if (saved) set({ data: saved });
      set({ claude, ready: true });
    },

    async createProject(kind, name, goal) {
      const id = uid('proj');
      const project: Project = {
        id, kind, name: name.trim() || PROFILES[kind].label, goal: goal.trim(), dir: `projects/${slug(name)}-${id.slice(-6)}`,
        sessionId: '', messages: [], activity: [], createdAt: now(), updatedAt: now(),
      };
      await ensureProjectDir(project.dir);
      commit((d) => void d.projects.unshift(project));
      return project;
    },

    deleteProject(id) {
      get().stop(id);
      commit((d) => void (d.projects = d.projects.filter((p) => p.id !== id))); // 폴더의 파일은 지우지 않는다
    },

    async send(projectId, text) {
      const project = get().data.projects.find((p) => p.id === projectId);
      if (!project || get().running.includes(projectId) || !text.trim()) return;
      const profile = PROFILES[project.kind];
      const ac = new AbortController();
      controllers.set(projectId, ac);
      set({ running: [...get().running, projectId] });

      const first = project.messages.length === 0;
      const prompt = first && project.goal ? `프로젝트 목표: ${project.goal}\n\n${text}` : text;
      patch(projectId, (p) => void p.messages.push({ id: uid('msg'), role: 'user', text, at: now() }));
      act(projectId, { kind: 'text', label: `요청: ${text.slice(0, 80)}` });

      let replyId = '';
      try {
        await runChat({
          runId: uid('run'), prompt, project: project.dir, tools: profile.tools, allowed: profile.allowed, guide: profile.guide,
          resume: project.sessionId || undefined, signal: ac.signal,
          onSession: (sid) => { if (sid && sid !== get().data.projects.find((p) => p.id === projectId)?.sessionId) patch(projectId, (p) => void (p.sessionId = sid)); },
          onText: (t) => patch(projectId, (p) => {
            const last = p.messages.find((m) => m.id === replyId);
            if (last) last.text += `\n\n${t}`;
            else { replyId = uid('msg'); p.messages.push({ id: replyId, role: 'assistant', text: t, at: now() }); }
          }),
          onTool: (t) => act(projectId, { kind: 'tool', tool: t.tool, label: t.label, detail: t.detail }),
          onUsage: (u) => {
            commit((d) => { d.usage.inputTokens += u.inputTokens; d.usage.outputTokens += u.outputTokens; d.usage.cacheTokens += u.cacheTokens; d.usage.costUsd += u.costUsd; d.usage.runs += 1; });
            const s = get().session;
            set({ session: { tokens: s.tokens + u.inputTokens + u.outputTokens, costUsd: s.costUsd + u.costUsd, runs: s.runs + 1 } });
          },
          onRateLimit: (l) => set({ rateLimits: { ...get().rateLimits, [l.kind]: l } }),
        });
        act(projectId, { kind: 'done', label: '이번 요청을 마쳤습니다' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        act(projectId, { kind: 'error', label: ac.signal.aborted ? '사용자가 중지했습니다' : '실패', detail: msg });
        if (!ac.signal.aborted) patch(projectId, (p) => void p.messages.push({ id: uid('msg'), role: 'assistant', text: `⚠️ ${msg}`, at: now() }));
      } finally {
        controllers.delete(projectId);
        set({ running: get().running.filter((x) => x !== projectId) });
      }
    },

    stop(projectId) {
      controllers.get(projectId)?.abort();
    },
  };
});
