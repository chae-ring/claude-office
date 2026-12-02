import { describe, expect, it } from 'vitest';
import { findPath, migrate, titleFrom } from '../store';

describe('findPath', () => {
  it('프롬프트 안의 폴더 경로를 찾는다', () => {
    expect(findPath('C:\\work\\myapp 에서 로그인 버그부터 고치고 싶어요')).toBe('C:\\work\\myapp');
    expect(findPath('경로는 D:/study/algo.')).toBe('D:/study/algo');
  });
  it('공백이 든 경로는 따옴표로 감싸면 찾는다', () => {
    expect(findPath('"C:\\My Work\\app" 이어서 하자')).toBe('C:\\My Work\\app');
  });
  it('경로가 없으면 undefined', () => {
    expect(findPath('웹앱을 만들고 싶어요')).toBeUndefined();
  });
});

describe('titleFrom', () => {
  it('프롬프트 첫 줄을 제목으로 쓰고 경로는 뺀다', () => {
    expect(titleFrom('메모 웹앱을 만들고 싶어요\n브라우저에만 저장')).toBe('메모 웹앱을 만들고 싶어요');
    expect(titleFrom('매우 긴 제목 '.repeat(10)).length).toBeLessThanOrEqual(30);
  });
  it('프롬프트가 비면 폴더 이름, 그것도 없으면 기본값', () => {
    expect(titleFrom('', 'C:\\work\\myapp')).toBe('myapp');
    expect(titleFrom('')).toBe('새 세션');
  });
});

describe('migrate', () => {
  it('v2(종류별 프로젝트)를 섹션 하나로 모아 올린다', () => {
    const d = migrate({ version: 2, projects: [{ id: 'p1', kind: 'dev', name: 'A', messages: [], activity: [] }], usage: { inputTokens: 1, outputTokens: 2, cacheTokens: 0, costUsd: 0.1, runs: 1 } });
    expect(d?.version).toBe(3);
    expect(d?.sections).toHaveLength(1);
    expect(d?.projects[0].sectionId).toBe(d?.sections[0].id);
    expect(d?.usage.runs).toBe(1);
  });
  it('모르는 형식은 버린다', () => {
    expect(migrate({ version: 1 })).toBeNull();
    expect(migrate(null)).toBeNull();
  });
  it('오늘 목록에서 없어진 세션은 뺀다', () => {
    const d = migrate({ version: 3, sections: [{ id: 's', name: 'x' }], projects: [{ id: 'a', sectionId: 's' }], today: ['a', 'gone'] });
    expect(d?.today).toEqual(['a']);
  });
});
