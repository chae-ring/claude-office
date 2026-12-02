import { useEffect, useRef, useState } from 'react';
import { chatOf, useStore } from '../store';
import type { Project } from '../types';
import { providerName } from '../lib/settings';
import { IconButton, ListIcon, PlusIcon, TrashIcon } from './Icons';
import { Popover } from './Popover';

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** 현재 대화 + 지난 대화 목록. 고르면 그 대화로 바뀐다. */
function ChatList({ project, anchor, close }: { project: Project; anchor: HTMLElement; close: () => void }) {
  const { openChat, deleteChat, running } = useStore();
  const busy = running.includes(project.id);
  const current = project.messages.length ? chatOf(project) : null;
  const past = project.history ?? [];
  return (
    <Popover anchor={anchor} onClose={close} align="right" minWidth={260}>
      <div className="chatlist">
        {current && (
          <div className="chatrow cur">
            <span className="ct">{current.title}</span>
            <small>현재 대화 · 메시지 {project.messages.length}개</small>
          </div>
        )}
        {past.map((c) => (
          <div key={c.id} className="chatrow">
            <button className="pick" disabled={busy} title={busy ? '작업 중에는 바꿀 수 없어요' : undefined} onClick={() => { openChat(project.id, c.id); close(); }}>
              <span className="ct">{c.title}</span>
              <small>{when(c.updatedAt)} · 메시지 {c.messages.length}개</small>
            </button>
            <IconButton label="대화 삭제" danger onClick={() => deleteChat(project.id, c.id)}><TrashIcon /></IconButton>
          </div>
        ))}
        {!current && past.length === 0 && <p className="none">아직 대화가 없습니다</p>}
      </div>
    </Popover>
  );
}

export function Chat({ project }: { project: Project }) {
  const { send, stop, running, agents, settings, newChat } = useStore();
  const [text, setText] = useState('');
  const [list, setList] = useState(false);
  const listBtn = useRef<HTMLSpanElement>(null);
  const busy = running.includes(project.id);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [project.messages.length, project.messages.at(-1)?.text]);
  useEffect(() => setList(false), [project.id]);

  const submit = () => {
    if (!text.trim() || busy) return;
    void send(project.id, text.trim());
    setText('');
  };
  const empty = project.messages.length === 0;
  const count = (project.history?.length ?? 0) + (empty ? 0 : 1);

  return (
    <section className="chat">
      <header className="panehead">
        <b>대화</b>
        <span className="panetools">
          <small>{agents[settings.provider]?.installed ? providerName(settings.provider) : '미리보기'}</small>
          <span ref={listBtn} className="anchor">
            <IconButton label={`대화 목록 (${count})`} onClick={() => setList((v) => !v)}><ListIcon /></IconButton>
          </span>
          <IconButton label="새 대화" onClick={() => { if (!empty && !busy) newChat(project.id); }}><PlusIcon /></IconButton>
        </span>
      </header>
      {list && listBtn.current && <ChatList project={project} anchor={listBtn.current} close={() => setList(false)} />}
      <div className="msgs">
        {empty && <p className="empty">요청을 적어 시작하세요.</p>}
        {project.messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>{m.text}</div>
        ))}
        {busy && <div className="msg working">작업 중…</div>}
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
