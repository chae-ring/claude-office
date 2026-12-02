import { create } from 'zustand';
import type { Activity, OfficeData, Phase, Project, ProjectKind, RateLimit, StaffState } from './types';
import { claudeStatus, ensureProjectDir, loadData, runChat, saveData, type ClaudeStatus } from './lib/bridge';
import { PROFILES, buildGuide, kickoffPrompt, roleForPhase, roleFromDescription, rolesOf, type RunOptions } from './lib/profiles';
import { limitsFor, loadSettings, saveSettings } from './lib/settings';

export const uid = (p: string) => `${p}_${crypto.randomUUID()}`;
const now = () => new Date().toISOString();
const slug = (s: string) => s.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'project';
const idle = (): StaffState => ({ status: 'idle', task: '', last: '', actions: 0 });
const emptyStaff = (kind: ProjectKind): Record<string, StaffState> => Object.fromEntries(rolesOf(kind).map((r) => [r.id, idle()]));
const PHASE_IDS: Phase[] = ['plan', 'design', 'build', 'test', 'maintain'];
const PHASE_NAME: Record<Phase, string> = { plan: '기획', design: '설계', build: '개발', test: '테스트', maintain: '유지보수' };

/** 응답에서 [[PHASE:x]] · [[NEXT: a | b]] 표식을 떼어 낸다. */
export function parseMarkers(text: string): { text: string; phase?: Phase; next?: string[] } {
  let phase: Phase | undefined;
  let next: string[] | undefined;
  const out = text
    .replace(/\[\[PHASE:\s*(\w+)\s*\]\]/g, (_, p: string) => ((phase = PHASE_IDS.find((x) => x === p.toLowerCase()) ?? phase), ''))
    .replace(/\[\[NEXT:\s*([^\]]*)\]\]/g, (_, n: string) => ((next = n.split('|').map((x) => x.trim()).filter(Boolean).slice(0, 3)), ''))
    .trim();
  return { text: out, phase, next };
}

export interface NewProject {
  kind: ProjectKind;
  name: string;
  goal: string;
  /** 가져올 기존 폴더 (절대 경로) */
  importDir?: string;
  /** 그 폴더에서 하던 Claude 대화를 이어 간다 */
  continuePrev?: boolean;
}

interface Store {
  ready: boolean;
  data: OfficeData;
  claude: ClaudeStatus | null;
  rateLimits: Record<string, RateLimit>;
  running: string[];
  session: { tokens: number; costUsd: number; runs: number };
  settings: RunOptions;
  setSettings: (s: Partial<RunOptions>) => void;
  init: () => Promise<void>;
  createProject: (n: NewProject) => Promise<Project>;
  deleteProject: (id: string) => void;
  send: (projectId: string, text: string, opts?: { prompt?: string; resume?: string }) => Promise<void>;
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
  const staffOf = (p: Project, who: string) => (p.staff[who] ??= idle());

  return {
    ready: false,
    data: { version: 2, projects: [], usage: { inputTokens: 0, outputTokens: 0, cacheTokens: 0, costUsd: 0, runs: 0 } },
    claude: null,
    rateLimits: {},
    running: [],
    session: { tokens: 0, costUsd: 0, runs: 0 },
    settings: loadSettings(),
    setSettings(p) {
      const next = { ...get().settings, ...p };
      saveSettings(next);
      set({ settings: next });
    },

    async init() {
      const [saved, claude] = await Promise.all([loadData().catch(() => null), claudeStatus().catch(() => ({ installed: false, version: '' }))]);
      if (saved) {
        // 이전 버전에서 만든 프로젝트에 새 필드를 채우고, 멈춘 상태를 푼다
        for (const p of saved.projects) {
          p.phase ??= 'plan';
          p.imported ??= false;
          p.suggestions ??= [];
          p.staff = { ...emptyStaff(p.kind), ...Object.fromEntries(Object.entries(p.staff ?? {}).map(([k, v]) => [k, { ...v, status: 'idle' as const }])) };
        }
        set({ data: saved });
      }
      set({ claude, ready: true });
    },

    async createProject(n) {
      const id = uid('proj');
      const imported = !!n.importDir;
      const folderName = n.importDir?.split(/[\\/]/).filter(Boolean).pop() ?? '';
      const name = n.name.trim() || folderName || PROFILES[n.kind].label;
      const project: Project = {
        id, kind: n.kind, name, goal: n.goal.trim(), imported, phase: 'plan', suggestions: [], staff: emptyStaff(n.kind),
        dir: n.importDir ?? `projects/${slug(name)}-${id.slice(-6)}`,
        sessionId: '', messages: [], activity: [], createdAt: now(), updatedAt: now(),
      };
      await ensureProjectDir(project.dir);
      commit((d) => void d.projects.unshift(project));
      // 처음 한 말로 바로 시작한다: 기획부터 (가져온 폴더는 현황 파악부터)
      if (project.goal || imported) {
        void get().send(id, project.goal || '(기존 프로젝트를 가져왔어요)', {
          prompt: kickoffPrompt(n.kind, project.goal, imported),
          resume: imported && n.continuePrev ? '__continue__' : undefined,
        });
      }
      return project;
    },

    deleteProject(id) {
      get().stop(id);
      commit((d) => void (d.projects = d.projects.filter((p) => p.id !== id))); // 폴더의 파일은 지우지 않는다
    },

    async send(projectId, text, opts) {
      const project = get().data.projects.find((p) => p.id === projectId);
      if (!project || get().running.includes(projectId) || !text.trim()) return;
      const profile = PROFILES[project.kind];
      const ac = new AbortController();
      controllers.set(projectId, ac);
      set({ running: [...get().running, projectId] });

      patch(projectId, (p) => {
        p.messages.push({ id: uid('msg'), role: 'user', text, at: now() });
        p.suggestions = [];
        for (const s of Object.values(p.staff)) Object.assign(s, idle());
        const first = get().settings.team ? 'lead' : roleForPhase(p.phase);
        staffOf(p, first).status = 'working';
        staffOf(p, first).task = text.slice(0, 60);
      });
      act(projectId, { kind: 'text', who: 'lead', label: `요청: ${text.slice(0, 80)}` });

      const cfg = get().settings;
      const { effort, maxBudget } = limitsFor(cfg);
      let curPhase: Phase = project.phase;
      const delegates = new Map<string, string>(); // 위임 tool_use id → 직원 id
      const roleName = (id: string) => rolesOf(project.kind).find((r) => r.id === id)?.name ?? id;
      let replyId = '';
      try {
        await runChat({
          runId: uid('run'), prompt: opts?.prompt ?? text, project: project.dir, allowed: profile.allowed,
          tools: cfg.team ? `${profile.tools},Agent` : profile.tools, effort, maxBudget,
          guide: buildGuide(project.kind, project.imported, cfg),
          resume: opts?.resume ?? (project.sessionId || undefined), signal: ac.signal,
          onSession: (sid) => { if (sid && sid !== get().data.projects.find((p) => p.id === projectId)?.sessionId) patch(projectId, (p) => void (p.sessionId = sid)); },
          onText: (raw) => {
            const m = parseMarkers(raw);
            if (m.phase && m.phase !== curPhase) {
              const from = roleForPhase(curPhase), to = roleForPhase(m.phase);
              curPhase = m.phase;
              patch(projectId, (p) => {
                p.phase = m.phase!;
                if (!cfg.team) { staffOf(p, from).status = 'idle'; staffOf(p, to).status = 'working'; staffOf(p, to).task = '단계 진행'; }
              });
              act(projectId, { kind: 'text', who: 'lead', label: `단계 시작: ${PHASE_NAME[m.phase]}` });
            }
            if (m.next) patch(projectId, (p) => void (p.suggestions = m.next!));
            if (!m.text) return;
            patch(projectId, (p) => {
              const last = p.messages.find((x) => x.id === replyId);
              if (last) last.text += `\n\n${m.text}`;
              else { replyId = uid('msg'); p.messages.push({ id: replyId, role: 'assistant', text: m.text, at: now() }); }
            });
          },
          onDelegate: ({ id, description }) => {
            const who = roleFromDescription(project.kind, description);
            delegates.set(id, who);
            const task = description.replace(/^[^:：]*[:：]\s*/, '') || description;
            patch(projectId, (p) => { const s = staffOf(p, who); s.status = 'working'; s.task = task; });
            act(projectId, { kind: 'tool', tool: 'Agent', who: 'lead', label: `${roleName(who)}에게 맡김: ${task}` });
          },
          onDelegateDone: (id) => {
            const who = delegates.get(id);
            if (!who) return;
            patch(projectId, (p) => { staffOf(p, who).status = 'idle'; });
            act(projectId, { kind: 'text', who, label: '맡은 일을 마쳤어요' });
          },
          onTool: (t) => {
            const who = (t.parent && delegates.get(t.parent)) || (cfg.team ? 'lead' : roleForPhase(curPhase));
            patch(projectId, (p) => { const s = staffOf(p, who); s.last = t.label; s.actions += 1; });
            act(projectId, { kind: 'tool', tool: t.tool, who, label: t.label, detail: t.detail });
          },
          onUsage: (u) => {
            commit((d) => { d.usage.inputTokens += u.inputTokens; d.usage.outputTokens += u.outputTokens; d.usage.cacheTokens += u.cacheTokens; d.usage.costUsd += u.costUsd; d.usage.runs += 1; });
            const s = get().session;
            set({ session: { tokens: s.tokens + u.inputTokens + u.outputTokens, costUsd: s.costUsd + u.costUsd, runs: s.runs + 1 } });
          },
          onRateLimit: (l) => set({ rateLimits: { ...get().rateLimits, [l.kind]: l } }),
        });
        act(projectId, { kind: 'done', who: 'lead', label: '이번 요청을 마쳤습니다' });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        act(projectId, { kind: 'error', who: 'lead', label: ac.signal.aborted ? '사용자가 중지했습니다' : '실패', detail: msg });
        if (!ac.signal.aborted) patch(projectId, (p) => void p.messages.push({ id: uid('msg'), role: 'assistant', text: `오류: ${msg}`, at: now() }));
      } finally {
        controllers.delete(projectId);
        patch(projectId, (p) => { for (const s of Object.values(p.staff)) { s.status = 'idle'; s.task = ''; } });
        set({ running: get().running.filter((x) => x !== projectId) });
      }
    },

    stop(projectId) {
      controllers.get(projectId)?.abort();
    },
  };
});
