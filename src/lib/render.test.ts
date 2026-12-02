import { describe, expect, it } from 'vitest';
import { buildHtmlPreview, markdownToHtml } from './render';
import { buildGuide, roleForPhase } from './profiles';

describe('markdownToHtml', () => {
  it('제목 · 목록 · 표 · 코드를 변환하고 HTML 은 이스케이프한다', () => {
    const h = markdownToHtml('# 제목\n\n- 하나\n- **둘**\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n<b>x</b>\n```');
    expect(h).toContain('<h1>제목</h1>');
    expect(h).toContain('<li><strong>둘</strong></li>');
    expect(h).toContain('<th>a</th>');
    expect(h).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
});

describe('buildHtmlPreview', () => {
  it('같은 폴더의 CSS · JS 를 인라인하고 저장소 대용품을 넣는다', async () => {
    const files: Record<string, string> = { 'web/a.css': 'body{color:red}', 'web/app.js': 'console.log(1)' };
    const out = await buildHtmlPreview('<html><head><link rel="stylesheet" href="a.css"></head><body><script src="app.js"></script></body></html>', 'web/index.html', async (p) => files[p] ?? '');
    expect(out).toContain('<style>body{color:red}</style>');
    expect(out).toContain('<script>console.log(1)</script>');
    expect(out).toContain('localStorage');
  });
  it('외부 주소나 폴더 밖 경로는 건드리지 않는다', async () => {
    const html = '<head><script src="https://cdn.x/a.js"></script><script src="../../x.js"></script></head>';
    const out = await buildHtmlPreview(html, 'index.html', async () => 'SHOULD_NOT_LOAD');
    expect(out).not.toContain('SHOULD_NOT_LOAD');
  });
});

describe('단계와 지침', () => {
  it('단계마다 담당 역할이 정해져 있다', () => {
    expect(roleForPhase('plan')).toBe('planner');
    expect(roleForPhase('test')).toBe('tester');
  });
  it('팀 모드는 켰을 때만 위임을 안내한다', () => {
    expect(buildGuide('dev', false, { team: false, saver: true })).not.toContain('Agent');
    expect(buildGuide('dev', false, { team: true, saver: false })).toContain('Agent');
  });
});
