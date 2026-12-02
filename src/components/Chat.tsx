import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { PROFILES } from '../lib/profiles';
import type { Project } from '../types';

export function Chat({ project }: { project: Project }) {
  const { send, stop, running, claude } = useStore();
  const [text, setText] = useState('');
  const busy = running.includes(project.id);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [project.messages.length, project.messages.at(-1)?.text]);

  const submit = () => {
    if (!text.trim() || busy) return;
    void send(project.id, text.trim());
    setText('');
  };
  const empty = project.messages.length === 0;

  return (
    <section className="chat">
      <header className="panehead"><b>대화</b><small>{claude?.installed ? 'Claude' : '미리보기'}</small></header>
      <div className="msgs">
        {empty && (
          <div className="starter">
            <p>무엇을 만들까요? 아래 예시를 눌러 시작하거나 직접 적어 주세요.</p>
            {PROFILES[project.kind].templates.map((t) => (
              <button key={t.title} className="chip" onClick={() => setText(t.prompt)}>{t.title}</button>
            ))}
          </div>
        )}
        {project.messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>{m.text}</div>
        ))}
        {busy && <div className="msg assistant typing"><i /><i /><i /></div>}
        <div ref={end} />
      </div>
      {!busy && project.suggestions.length > 0 && (
        <div className="suggest">
          {project.suggestions.map((s) => (
            <button key={s} className="chip" onClick={() => void send(project.id, s)}>{s}</button>
          ))}
        </div>
      )}
      <div className="composer">
        <textarea
          value={text}
          placeholder={busy ? '작업 중… 끝나면 이어서 보낼 수 있어요' : '요청을 적고 Enter (줄바꿈은 Shift+Enter)'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
        />
        {busy ? <button className="send stop" onClick={() => stop(project.id)}>중지</button> : <button className="send primary" onClick={submit} disabled={!text.trim()}>보내기</button>}
      </div>
    </section>
  );
}
