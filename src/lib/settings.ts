import type { RunOptions } from './profiles';

const KEY = 'claude-office/settings';
export const DEFAULT_SETTINGS: RunOptions = { team: false, saver: true };

export function loadSettings(): RunOptions {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveSettings(s: RunOptions) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** 요청 한 번에 쓸 수 있는 최대 비용(USD)과 노력 수준 */
export const limitsFor = (s: RunOptions) => ({ effort: s.saver ? 'low' : 'medium', maxBudget: s.saver ? 0.5 : 2 });
