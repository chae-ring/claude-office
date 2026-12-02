import { create } from 'zustand';
import type { Activity, OfficeData, Phase, Project, RateLimit, Section, StaffState } from './types';
import { agentStatus, ensureProjectDir, loadData, runChat, saveData, type AgentStatus } from './lib/bridge';
import { ALLOWED, TOOLS, buildGuide, kickoffPrompt, roleForPhase, roleFromDescription, rolesOf, type RunOptions } from './lib/profiles';
import { PROVIDERS, limitsFor, loadSettings, saveSettings, type Provider, type Settings } from './lib/settings';

export const uid = (p: string) => `${p}_${crypto.randomUUID()}`;
const now = () => new Date().toISOString();
const slug = (s: string) => s.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'project';
const idle = (): StaffState => ({ status: 'idle', task: '', last: '', actions: 0 });
const emptyStaff = (): Record<string, StaffState> => Object.fromEntries(rolesOf().map((r) => [r.id, idle()]));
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

export interface NewSession {
  sectionId: string;
  /** 비우면 프롬프트에서 만든다 */
  title: string;
  prompt: string;
  /** 연결할 기존 폴더 (비우면 프롬프트 안의 경로를 찾는다) */
  folder?: string;
  /** 그 폴더에서 하던 Claude 대화를 이어 간다 */
  continuePrev?: boolean;
}

const QUOTED_PATH = /["'“]([A-Za-z]:[\\/][^"'”\r\n]+)["'”]/; // 공백이 든 경로는 따옴표로 감싼다
const BARE_PATH = /[A-Za-z]:[\\/][^\s"'<>|?*]*/;
/** 프롬프트 안에 적힌 폴더 경로 (예: C:\work\myapp, "C:\my work\app") 를 찾는다. */
export function findPath(text: string): string | undefined {
  const q = text.match(QUOTED_PATH);
  if (q) return q[1].trim();
  const m = text.match(BARE_PATH);
  return m ? m[0].replace(/[.,;:)\]]+$/, '') : undefined;
}
/** 세션 제목: 프롬프트 첫 줄(경로 제외) → 폴더 이름 → 기본값 */
export function titleFrom(prompt: string, folder?: string): string {
  const line = prompt.replace(QUOTED_PATH, '').replace(BARE_PATH, '').split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  const t = line.replace(/\s+/g, ' ').slice(0, 30).trim();
  return t || folder?.split(/[\\/]/).filter(Boolean).pop() || '새 세션';
}

const DEFAULT_SECTIONS = ['프로젝트', '스터디', '과제'];
const emptyData = (): OfficeData => ({
  version: 3,
  sections: DEFAULT_SECTIONS.map((name) => ({ id: uid('sec'), name })),
  projects: [],
  today: [],
  usage: { inputTokens: 0, outputTokens: 0, cacheTokens: 0, costUsd: 0, runs: 0 },
});

/** 저장된 데이터를 현재 형식으로 올린다. v2(종류별 프로젝트) 는 섹션 하나로 모은다. */
export function migrate(raw: unknown): OfficeData | null {
  const d = raw as { version?: number; projects?: any[]; sections?: Section[]; today?: string[]; usage?: OfficeData['usage'] } | null;
  if (!d || (d.version !== 2 && d.version !== 3)) return null;
  const base = emptyData();
  const sections = d.version === 3 && d.sections?.length ? d.sections : [{ id: uid('sec'), name: '기본' }];
  const projects: Project[] = (d.projects ?? []).map((p) => ({
    ...p,
    sectionId: sections.some((x) => x.id === p.sectionId) ? p.sectionId : sections[0].id,
    phase: p.phase ?? 'plan',
    imported: p.imported ?? false,
    suggestions: p.suggestions ?? [],
    staff: { ...emptyStaff(), ...Object.fromEntries(Object.entries(p.staff ?? {}).map(([k, v]) => [k, { ...(v as StaffState), status: 'idle' as const }])) },
  }));
  return { ...base, version: 3, sections, projects, today: (d.today ?? []).filter((id) => projects.some((p) => p.id === id)), usage: d.usage ?? base.usage };
}

interface Store {
  ready: boolean;
  data: OfficeData;
  /** 모델별 설치 상태 (아직 확인 전이면 키가 없다) */
  agents: Partial<Record<Provider, AgentStatus>>;
  rateLimits: Record<string, RateLimit>;
  running: string[];
  session: { tokens: number; costUsd: number; runs: number };
  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
  init: () => Promise<void>;
  /** 'home' = 섹션 · 오늘 작업 고르기, 'work' = 작업 창 */
  view: 'home' | 'work';
  activeId: string | null;
  goHome: () => void;
  startWork: (ids: string[]) => void;
  openSession: (id: string) => void;
  addSection: (name: string) => string;
  renameSection: (id: string, name: string) => void;
  deleteSection: (id: string) => void;
  moveSession: (id: string, sectionId: string) => void;
  renameSession: (id: string, name: string) => void;
  createSession: (n: NewSession) => Promise<Project>;
  deleteSession: (id: string) => void;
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
  /** 팀 병렬 작업은 Claude 의 하위 에이전트 기능이라 다른 모델에서는 쓰지 않는다. */
  const teamOn = () => get().settings.team && get().settings.provider === 'claude';
  const staffOf = (p: Project, who: string) => (p.staff[who] ??= idle());

  return {
    ready: false,
    data: emptyData(),
    view: 'home',
    activeId: null,
    agents: {},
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
      const none: AgentStatus = { installed: false, version: '' };
      const [saved, ...found] = await Promise.all([loadData().catch(() => null), ...PROVIDERS.map((p) => agentStatus(p.id).catch(() => none))]);
      const data = migrate(saved);
      if (data) set({ data });
      set({ agents: Object.fromEntries(PROVIDERS.map((p, i) => [p.id, found[i]])), ready: true });
      if (!data) commit(() => {}); // 첫 실행: 기본 섹션을 저장해 둔다
    },

    goHome: () => set({ view: 'home' }),
    startWork(ids) {
      commit((d) => void (d.today = ids));
      set({ view: 'work', activeId: ids[0] ?? null });
    },
    openSession: (id) => set({ activeId: id }),
    addSection(name) {
      const id = uid('sec');
      commit((d) => void d.sections.push({ id, name: name.trim() || '새 섹션' }));
      return id;
    },
    renameSection: (id, name) => commit((d) => { const x = d.sections.find((sec) => sec.id === id); if (x && name.trim()) x.name = name.trim(); }),
    deleteSection(id) {
      const gone = get().data.projects.filter((p) => p.sectionId === id).map((p) => p.id);
      gone.forEach((g) => get().stop(g));
      commit((d) => {
        d.sections = d.sections.filter((x) => x.id !== id);
        d.projects = d.projects.filter((p) => p.sectionId !== id); // 폴더의 파일은 지우지 않는다
        d.today = d.today.filter((t) => !gone.includes(t));
      });
    },
    moveSession: (id, sectionId) => patch(id, (p) => void (p.sectionId = sectionId)),
    renameSession: (id, name) => { if (name.trim()) patch(id, (p) => void (p.name = name.trim())); },

    async createSession(n) {
      const id = uid('proj');
      const wanted = n.folder || findPath(n.prompt);
      let linked: string | undefined = wanted;
      if (wanted) { try { await ensureProjectDir(wanted); } catch { linked = undefined; } } // 없는 경로면 연결하지 않는다
      const name = n.title.trim() || titleFrom(n.prompt, linked);
      const project: Project = {
        id, sectionId: n.sectionId, name, goal: n.prompt.trim(), imported: !!linked, phase: 'plan', suggestions: [], staff: emptyStaff(),
        dir: linked ?? `projects/${slug(name)}-${id.slice(-6)}`,
        sessionId: '', messages: [], activity: [], createdAt: now(), updatedAt: now(),
      };
      if (!linked) await ensureProjectDir(project.dir);
      commit((d) => { d.projects.unshift(project); d.today.push(id); });
      set({ view: 'work', activeId: id });
      void get().send(id, project.goal, { prompt: kickoffPrompt(project.goal, !!linked), resume: linked && n.continuePrev ? '__continue__' : undefined });
      return project;
    },

    deleteSession(id) {
      get().stop(id);
      commit((d) => { d.projects = d.projects.filter((p) => p.id !== id); d.today = d.today.filter((t) => t !== id); });
      if (get().activeId === id) set({ activeId: get().data.today[0] ?? null });
      if (!get().data.today.length) set({ view: 'home' });
    },

    async send(projectId, text, opts) {
      const project = get().data.projects.find((p) => p.id === projectId);
      if (!project || get().running.includes(projectId) || !text.trim()) return;
      const ac = new AbortController();
      controllers.set(projectId, ac);
      set({ running: [...get().running, projectId] });

      patch(projectId, (p) => {
        p.messages.push({ id: uid('msg'), role: 'user', text, at: now() });
        p.suggestions = [];
        for (const s of Object.values(p.staff)) Object.assign(s, idle());
        const first = teamOn() ? 'lead' : roleForPhase(p.phase);
        staffOf(p, first).status = 'working';
        staffOf(p, first).task = text.slice(0, 60);
      });
      act(projectId, { kind: 'text', who: 'lead', label: `요청: ${text.slice(0, 80)}` });

      const cfg = { ...get().settings, team: teamOn() };
      const { effort, maxBudget } = limitsFor(cfg);
      let curPhase: Phase = project.phase;
      const delegates = new Map<string, string>(); // 위임 tool_use id → 직원 id
      const roleName = (id: string) => rolesOf().find((r) => r.id === id)?.name ?? id;
      let replyId = '';
      try {
        await runChat({
          runId: uid('run'), provider: cfg.provider, prompt: opts?.prompt ?? text, project: project.dir, allowed: ALLOWED,
          tools: cfg.team ? `${TOOLS},Agent` : TOOLS, effort, maxBudget,
          guide: buildGuide(project.imported, cfg),
          // 이전 대화는 같은 모델일 때만 이어 간다 (다른 모델의 대화 번호는 쓸 수 없다)
          resume: opts?.resume ?? (project.sessionId && (project.agent ?? 'claude') === cfg.provider ? project.sessionId : undefined), signal: ac.signal,
          onSession: (sid) => { if (sid && sid !== get().data.projects.find((p) => p.id === projectId)?.sessionId) patch(projectId, (p) => { p.sessionId = sid; p.agent = cfg.provider; }); },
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
            const who = roleFromDescription(description);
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
