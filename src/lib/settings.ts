import type { RunOptions } from './profiles';

export type Provider = 'claude' | 'codex' | 'gemini';

export const PROVIDERS: { id: Provider; name: string; vendor: string; note: string }[] = [
  { id: 'claude', name: 'Claude', vendor: 'Anthropic', note: '단계 안내, 팀 병렬 작업, 사용량 한도 표시까지 모두 지원합니다.' },
  { id: 'codex', name: 'Codex', vendor: 'OpenAI', note: '작업 폴더 안에서 파일을 고치고 명령을 실행합니다. 한도와 비용은 표시되지 않습니다.' },
  { id: 'gemini', name: 'Gemini', vendor: 'Google', note: '파일 수정은 자동으로 허락하고 명령 실행은 막습니다. 한도와 비용은 표시되지 않습니다.' },
];
export const providerName = (p: Provider) => PROVIDERS.find((x) => x.id === p)?.name ?? p;

export interface Settings extends RunOptions {
  provider: Provider;
}

const KEY = 'claude-office/settings';
export const DEFAULT_SETTINGS: Settings = { team: false, saver: true, provider: 'claude' };

export function loadSettings(): Settings {
  try {
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings;
    return PROVIDERS.some((p) => p.id === s.provider) ? s : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** 요청 한 번에 쓸 수 있는 최대 비용(USD)과 노력 수준 */
export const limitsFor = (s: RunOptions) => ({ effort: s.saver ? 'low' : 'medium', maxBudget: s.saver ? 0.5 : 2 });
