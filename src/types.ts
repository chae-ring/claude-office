export type ProjectKind = 'automation' | 'dev' | 'docs';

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
  label: string;
  detail?: string;
}
export interface Project {
  id: string;
  kind: ProjectKind;
  name: string;
  goal: string;
  /** 데이터 폴더 기준 상대 경로 */
  dir: string;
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
