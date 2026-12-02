export type ProjectKind = 'automation' | 'dev' | 'docs';
/** 기획 → 설계 → 개발 → 테스트 → 유지보수 */
export type Phase = 'plan' | 'design' | 'build' | 'test' | 'maintain';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
}
/** 진행 화면의 한 줄: Claude 가 한 일 (도구 사용 · 말 · 결과) */
export interface Activity {
  id: string;
  at: string;
  kind: 'tool' | 'text' | 'done' | 'error';
  /** 도구 이름 (tool 일 때) */
  tool?: string;
  /** 한 직원 id ('lead' 는 총괄) */
  who?: string;
  label: string;
  detail?: string;
}
/** 직원 한 명의 지금 상태 */
export interface StaffState {
  status: 'idle' | 'working';
  task: string;
  /** 방금 한 일 */
  last: string;
  actions: number;
}
export interface Project {
  id: string;
  kind: ProjectKind;
  name: string;
  goal: string;
  /** 상대 경로면 데이터 폴더 안, 절대 경로면 가져온 기존 폴더 */
  dir: string;
  imported: boolean;
  phase: Phase;
  /** Claude 가 제안한 다음 말 (칩) */
  suggestions: string[];
  staff: Record<string, StaffState>;
  /** Claude 대화 세션 (--resume) */
  sessionId: string;
  messages: ChatMessage[];
  activity: Activity[];
  createdAt: string;
  updatedAt: string;
}
export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheTokens: number;
  costUsd: number;
  runs: number;
}
export interface RateLimit {
  /** 'five_hour' | 'seven_day' */
  kind: string;
  status: string;
  resetsAt?: number;
  utilization?: number;
}
export interface OfficeData {
  version: 2;
  projects: Project[];
  usage: Usage;
}
