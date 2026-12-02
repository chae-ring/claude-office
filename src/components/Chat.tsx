import { useEffect, useRef, useState } from 'react';
import { chatOf, useStore } from '../store';
import type { Project } from '../types';
import { providerName } from '../lib/settings';
import { saveAttachment } from '../lib/bridge';
import { ClipIcon, CloseIcon, IconButton, ListIcon, PlusIcon, TrashIcon } from './Icons';
import { Popover } from './Popover';

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const MAX_FILES = 10;
const MAX_BYTES = 25 * 1024 * 1024;

interface Pending {
  id: string;
  file: File;
  /** 그림이면 작은 미리보기 주소 */
  thumb?: string;
}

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
  const [pending, setPending] = useState<Pending[]>([]);
  const [notice, setNotice] = useState('');
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState(false);
  const listBtn = useRef<HTMLSpanElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const busy = running.includes(project.id) || sending;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [project.messages.length, project.messages.at(-1)?.text]);
  useEffect(() => { setList(false); setPending([]); setNotice(''); }, [project.id]);
  useEffect(() => () => pending.forEach((p) => p.thumb && URL.revokeObjectURL(p.thumb)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (files: File[]) => {
    const ok: Pending[] = [];
    let skipped = '';
    for (const f of files) {
      if (pending.length + ok.length >= MAX_FILES) { skipped = `한 번에 ${MAX_FILES}개까지 올릴 수 있어요.`; break; }
      if (f.size > MAX_BYTES) { skipped = `${f.name} 은(는) 25MB 를 넘어 올릴 수 없어요.`; continue; }
      ok.push({ id: `${f.name}-${f.size}-${Math.random()}`, file: f, thumb: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined });
    }
    setNotice(skipped);
    if (ok.length) setPending((p) => [...p, ...ok]);
  };
  const drop = (id: string) => setPending((p) => { const x = p.find((q) => q.id === id); if (x?.thumb) URL.revokeObjectURL(x.thumb); return p.filter((q) => q.id !== id); });

  const submit = async () => {
    if ((!text.trim() && !pending.length) || busy) return;
    setSending(true);
    setNotice('');
    try {
      const files: { name: string; path: string }[] = [];
      for (const p of pending) files.push({ name: p.file.name, path: await saveAttachment(project.dir, p.file) });
      pending.forEach((p) => p.thumb && URL.revokeObjectURL(p.thumb));
      setPending([]);
      const t = text.trim();
      setText('');
      void send(project.id, t, { files });
    } catch (e) {
      setNotice(`파일을 저장하지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSending(false);
    }
  };
  const empty = project.messages.length === 0;
  const count = (project.history?.length ?? 0) + (empty ? 0 : 1);

  return (
    <section
      className={`chat ${over ? 'dropping' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
    >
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
        {empty && <p className="empty">요청을 적어 시작하세요. 파일이나 그림은 끌어다 놓거나 붙여넣을 수 있어요.</p>}
        {project.messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.text}
            {m.files && m.files.length > 0 && <div className="msgfiles">{m.files.map((f) => <span key={f.path} className="filechip" title={f.path}>{f.name}</span>)}</div>}
          </div>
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
      {notice && <p className="notice">{notice}</p>}
      <div className="composer">
        {pending.length > 0 && (
          <div className="pending">
            {pending.map((p) => (
              <span key={p.id} className="pfile">
                {p.thumb ? <img src={p.thumb} alt="" /> : null}
                <span className="pname">{p.file.name}</span>
                <button type="button" aria-label={`${p.file.name} 빼기`} onClick={() => drop(p.id)}><CloseIcon /></button>
              </span>
            ))}
          </div>
        )}
        <div className="composerrow">
          <input ref={picker} type="file" multiple hidden onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
          <IconButton label="파일이나 그림 올리기" onClick={() => picker.current?.click()}><ClipIcon /></IconButton>
          <textarea
            value={text}
            placeholder={busy ? '작업 중… 끝나면 이어서 보낼 수 있어요' : '요청을 적고 Enter (줄바꿈은 Shift+Enter)'}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); add(fs); } }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
          />
          {running.includes(project.id)
            ? <button className="send stop" onClick={() => stop(project.id)}>중지</button>
            : <button className="send primary" onClick={() => void submit()} disabled={(!text.trim() && !pending.length) || busy}>보내기</button>}
        </div>
      </div>
    </section>
  );
}
