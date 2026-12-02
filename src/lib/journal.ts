import type { Activity } from '../types';

export interface Entry {
  key: string;
  /** 사용자가 한 요청 */
  title: string;
  at: string;
  status: 'running' | 'done' | 'error' | 'stopped';
  /** 끝난 뒤 Claude 가 정리한 내용 */
  summary: string;
  /** 도구로 한 일 (시간순) */
  steps: Activity[];
  /** 만들거나 고친 파일 */
  files: string[];
  /** 실행한 명령 수 */
  runs: number;
}

const base = (p: string) => p.split(/[\\/]/).pop() ?? p;

/**
 * 활동 기록을 요청 단위로 묶는다 (업무일지). 최근 요청이 앞에 온다.
 * 요청 표시(req)가 없는 예전 기록은 '요청:' 줄을 경계로 나눈다.
 */
export function buildJournal(activity: Activity[], runningNow: boolean): Entry[] {
  const groups: Entry[] = [];
  let legacy = 0;
  for (const a of activity) {
    const starts = a.kind === 'text' && a.label.startsWith('요청: ');
    let g = groups.at(-1);
    const sameReq = !!a.req && g?.key === a.req;
    if (!g || (a.req ? !sameReq : starts)) {
      g = { key: a.req ?? `old-${legacy++}`, title: '', at: a.at, status: 'done', summary: '', steps: [], files: [], runs: 0 };
      groups.push(g);
    }
    if (starts) g.title = a.label.slice('요청: '.length);
    else if (a.kind === 'tool') {
      g.steps.push(a);
      if ((a.tool === 'Write' || a.tool === 'Edit') && a.detail && !g.files.includes(base(a.detail))) g.files.push(base(a.detail));
      if (a.tool === 'Bash') g.runs += 1;
    } else if (a.kind === 'done') { g.status = 'done'; g.summary = a.detail ?? ''; }
    else if (a.kind === 'error') { g.status = a.label === '실패' ? 'error' : 'stopped'; g.summary = a.detail ?? ''; }
    else if (a.kind === 'text' && !g.title) g.title = a.label;
  }
  const last = groups.at(-1);
  if (last && runningNow) last.status = 'running';
  return groups.map((g) => ({ ...g, title: g.title || '이전 작업' })).reverse();
}

export interface PreviewFile {
  path: string;
  modified: number;
}
const isPage = (p: string) => /\.(html?|md|png|jpe?g|gif|webp|svg)$/i.test(p) && !p.startsWith('attachments/');

/** 미리볼 만한 파일을 최근 수정 순으로. 첨부 파일은 뺀다. */
export function previewCandidates(files: { path: string; is_dir: boolean; modified?: number }[]): PreviewFile[] {
  return files
    .filter((f) => !f.is_dir && isPage(f.path))
    .map((f) => ({ path: f.path, modified: f.modified ?? 0 }))
    .sort((a, b) => b.modified - a.modified || a.path.localeCompare(b.path));
}

/** 처음 보여 줄 파일: 결과물 폴더(output/)의 가장 최근 것 → index.html → 가장 최근 파일 */
export function defaultPreview(list: PreviewFile[]): string | null {
  return list.find((f) => f.path.startsWith('output/'))?.path ?? list.find((f) => f.path === 'index.html')?.path ?? list[0]?.path ?? null;
}

/** 글 앞부분에서 첫 웹 주소 (게시한 곳). */
export function firstUrl(text: string): string | null {
  return text.slice(0, 1500).match(/https?:\/\/[^\s)<>"']+/)?.[0].replace(/[.,;]+$/, '') ?? null;
}
