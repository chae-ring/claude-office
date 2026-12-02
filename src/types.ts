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
  /** 담당 id ('lead' 는 총괄) */
  who?: string;
  label: string;
  detail?: string;
}
/** 담당 한 명의 지금 상태 */
export interface StaffState {
  status: 'idle' | 'working';
  task: string;
  /** 방금 한 일 */
  last: string;
  actions: number;
}
export interface Section {
  id: string;
  name: string;
}
/** 작업 세션 하나. (코드에서는 Project 라는 이름을 그대로 쓴다) */
export interface Project {
  id: string;
  sectionId: string;
  /** 세션 제목 */
  name: string;
  /** 처음 적은 프롬프트 */
  goal: string;
  /** 상대 경로면 데이터 폴더 안, 절대 경로면 연결한 기존 폴더 */
  dir: string;
  /** 기존 폴더를 연결한 세션 */
  imported: boolean;
  phase: Phase;
  /** Claude 가 제안한 다음 말 (칩) */
  suggestions: string[];
  staff: Record<string, StaffState>;
  /** Claude 대화 세션 (--resume) */
  sessionId: string;
  /** sessionId 를 만든 모델 (없으면 claude) */
  agent?: 'claude' | 'codex' | 'gemini';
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
  version: 3;
  sections: Section[];
  projects: Project[];
  /** 오늘 작업으로 고른 세션 */
  today: string[];
  usage: Usage;
}
