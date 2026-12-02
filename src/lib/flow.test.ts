import { describe, expect, it } from 'vitest';
import { parseMarkers } from '../store';
import { handleLine, type ChatRequest } from './bridge';
import { roleFromDescription } from './profiles';

describe('parseMarkers', () => {
  it('단계 표식과 다음 제안을 떼어 낸다', () => {
    const r = parseMarkers('[[PHASE:design]]\n설계를 시작합니다.\n[[NEXT: 개발로 가줘 | 설계를 더 다듬어줘 ]]');
    expect(r.phase).toBe('design');
    expect(r.next).toEqual(['개발로 가줘', '설계를 더 다듬어줘']);
    expect(r.text).toBe('설계를 시작합니다.');
  });
  it('표식이 없으면 그대로 둔다', () => {
    expect(parseMarkers('안녕하세요')).toEqual({ text: '안녕하세요', phase: undefined, next: undefined });
  });
  it('모르는 단계 이름은 무시한다', () => {
    expect(parseMarkers('[[PHASE:launch]]x').phase).toBeUndefined();
  });
});

describe('roleFromDescription', () => {
  it('"역할명: 할 일" 앞머리로 직원을 찾는다', () => {
    expect(roleFromDescription('dev', '개발자: 로그인 구현')).toBe('builder');
    expect(roleFromDescription('docs', '검토자: 오탈자 확인')).toBe('tester');
    expect(roleFromDescription('dev', '아무거나')).toBe('lead');
  });
});

describe('handleLine', () => {
  const run = () => {
    const log: string[] = [];
    const req = {
      onText: (t: string) => log.push(`text:${t}`),
      onTool: (t: { label: string; parent?: string }) => log.push(`tool:${t.label}@${t.parent ?? '-'}`),
      onDelegate: (d: { id: string; description: string }) => log.push(`delegate:${d.id}:${d.description}`),
      onDelegateDone: (id: string) => log.push(`done:${id}`),
    } as unknown as ChatRequest;
    return { log, feed: (e: object) => handleLine(JSON.stringify(e), req) };
  };
  it('위임 · 팀원 도구 · 완료를 구분한다', () => {
    const { log, feed } = run();
    feed({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'T1', name: 'Agent', input: { description: '개발자: 구현' } }] } });
    feed({ type: 'assistant', parent_tool_use_id: 'T1', message: { content: [{ type: 'tool_use', id: 'x', name: 'Write', input: { file_path: 'C:\\p\\a.txt' } }] } });
    feed({ type: 'system', subtype: 'task_notification', tool_use_id: 'T1', status: 'completed' });
    expect(log).toEqual(['delegate:T1:개발자: 구현', 'tool:a.txt 만들기@T1', 'done:T1']);
  });
  it('팀원의 혼잣말은 대화에 싣지 않는다', () => {
    const { log, feed } = run();
    feed({ type: 'assistant', parent_tool_use_id: 'T1', message: { content: [{ type: 'text', text: '속으로 생각' }] } });
    feed({ type: 'assistant', message: { content: [{ type: 'text', text: '총괄 답변' }] } });
    expect(log).toEqual(['text:총괄 답변']);
  });
});
