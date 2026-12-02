import { describe, expect, it } from 'vitest';
import { buildJournal, defaultPreview, firstUrl, previewCandidates } from './journal';
import type { Activity } from '../types';

let n = 0;
const act = (a: Partial<Activity> & Pick<Activity, 'kind' | 'label'>): Activity => ({ id: `a${n++}`, at: '2026-01-01T00:00:00Z', ...a });

describe('업무일지', () => {
  it('요청 단위로 묶고 최근 요청이 앞에 온다', () => {
    const j = buildJournal([
      act({ kind: 'text', label: '요청: velog 글 써줘', req: 'r1' }),
      act({ kind: 'tool', tool: 'Write', label: 'post.md 만들기', detail: 'C:\\w\\output\\post.md', req: 'r1' }),
      act({ kind: 'tool', tool: 'Bash', label: '실행: node post.mjs', req: 'r1' }),
      act({ kind: 'done', label: '이번 요청을 마쳤습니다', detail: '글을 올렸어요', req: 'r1' }),
      act({ kind: 'text', label: '요청: 제목 고쳐줘', req: 'r2' }),
      act({ kind: 'error', label: '사용자가 중지했습니다', detail: 'x', req: 'r2' }),
    ], false);
    expect(j.map((e) => e.title)).toEqual(['제목 고쳐줘', 'velog 글 써줘']);
    expect(j[0].status).toBe('stopped');
    expect(j[1]).toMatchObject({ status: 'done', summary: '글을 올렸어요', files: ['post.md'], runs: 1 });
    expect(j[1].steps).toHaveLength(2);
  });
  it('지금 도는 요청은 진행 중으로 본다', () => {
    const j = buildJournal([act({ kind: 'text', label: '요청: 일해줘', req: 'r1' }), act({ kind: 'tool', tool: 'Read', label: 'a 읽기', req: 'r1' })], true);
    expect(j[0].status).toBe('running');
  });
  it('실패는 오류로 본다', () => {
    const j = buildJournal([act({ kind: 'text', label: '요청: 일', req: 'r1' }), act({ kind: 'error', label: '실패', detail: '로그인 필요', req: 'r1' })], false);
    expect(j[0]).toMatchObject({ status: 'error', summary: '로그인 필요' });
  });
  it('요청 표시가 없는 예전 기록은 요청 줄을 경계로 나눈다', () => {
    const j = buildJournal([
      act({ kind: 'text', label: '요청: 첫 일' }), act({ kind: 'tool', tool: 'Write', label: 'a', detail: 'a.txt' }),
      act({ kind: 'text', label: '요청: 둘째 일' }), act({ kind: 'tool', tool: 'Write', label: 'b', detail: 'b.txt' }),
    ], false);
    expect(j.map((e) => e.title)).toEqual(['둘째 일', '첫 일']);
    expect(j[1].files).toEqual(['a.txt']);
  });
});

describe('미리보기 고르기', () => {
  const files = [
    { path: 'docs/PROJECT.md', is_dir: false, modified: 100 },
    { path: 'index.html', is_dir: false, modified: 200 },
    { path: 'output', is_dir: true, modified: 300 },
    { path: 'output/old.md', is_dir: false, modified: 250 },
    { path: 'output/new.md', is_dir: false, modified: 400 },
    { path: 'output/shot.png', is_dir: false, modified: 300 },
    { path: 'attachments/ref.png', is_dir: false, modified: 900 },
    { path: 'notes.txt', is_dir: false, modified: 999 },
  ];
  it('첨부와 글자 파일은 빼고 최근 수정 순으로 모은다', () => {
    expect(previewCandidates(files).map((f) => f.path)).toEqual(['output/new.md', 'output/shot.png', 'output/old.md', 'index.html', 'docs/PROJECT.md']);
  });
  it('결과물 폴더의 가장 최근 것을 먼저 보여 준다', () => {
    expect(defaultPreview(previewCandidates(files))).toBe('output/new.md');
  });
  it('결과물 폴더가 없으면 index.html, 그것도 없으면 가장 최근 파일', () => {
    expect(defaultPreview(previewCandidates(files.filter((f) => !f.path.startsWith('output'))))).toBe('index.html');
    expect(defaultPreview(previewCandidates([{ path: 'a.md', is_dir: false, modified: 1 }, { path: 'b.md', is_dir: false, modified: 2 }]))).toBe('b.md');
    expect(defaultPreview([])).toBeNull();
  });
});

describe('실시간 화면', () => {
  it('자동화가 output/live.png 를 새로 저장하면 그 화면이 먼저 뜬다', () => {
    const base = [{ path: 'output/post.md', is_dir: false, modified: 300 }, { path: 'output/live.png', is_dir: false, modified: 200 }];
    expect(defaultPreview(previewCandidates(base))).toBe('output/post.md');
    expect(defaultPreview(previewCandidates([base[0], { ...base[1], modified: 400 }]))).toBe('output/live.png');
  });
});

describe('게시 주소', () => {
  it('글 앞부분의 첫 주소를 찾고 끝의 문장부호는 뗀다', () => {
    expect(firstUrl('게시: https://velog.io/@me/post-1.\n본문')).toBe('https://velog.io/@me/post-1');
    expect(firstUrl('주소 없음')).toBeNull();
  });
});
