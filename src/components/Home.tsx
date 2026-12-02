import { useState } from 'react';
import { useStore } from '../store';
import { PHASES } from '../lib/profiles';
import { EditableText } from './EditableText';
import { IconButton, PlusIcon, TrashIcon } from './Icons';
import type { Ask } from './Confirm';

const PHASE_NAME = Object.fromEntries(PHASES.map((p) => [p.id, p.name]));
const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) : '');

/** 시작 화면: 섹션별 세션에서 오늘 할 작업을 고르고 작업 창으로 들어간다. */
export function Home({ onNew, onAsk }: { onNew: (sectionId: string) => void; onAsk: (a: Ask) => void }) {
  const { data, running, startWork, addSection, renameSection, deleteSection, moveSession, renameSession, deleteSession } = useStore();
  const [picked, setPicked] = useState<string[]>(data.today);
  const [adding, setAdding] = useState(false);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const ids = picked.filter((id) => data.projects.some((p) => p.id === id));

  return (
    <div className="home">
      <div className="homehead">
        <div>
          <h1>오늘 할 작업</h1>
          <p>작업할 세션을 고르고 시작하세요.</p>
        </div>
        <div className="homeactions">
          <IconButton label="섹션 추가" onClick={() => setAdding(true)}><PlusIcon /></IconButton>
          <button className="primary startbtn" disabled={ids.length === 0} onClick={() => startWork(ids)}>
            작업 시작{ids.length > 0 && <span className="count">{ids.length}</span>}
          </button>
        </div>
      </div>

      <div className="sections">
        {data.sections.map((sec) => {
          const list = data.projects.filter((p) => p.sectionId === sec.id);
          const n = list.filter((p) => picked.includes(p.id)).length;
          return (
            <section key={sec.id} className="section">
              <header>
                <input
                  type="checkbox" aria-label="이 섹션 모두 선택" disabled={list.length === 0}
                  checked={list.length > 0 && n === list.length}
                  ref={(el) => { if (el) el.indeterminate = n > 0 && n < list.length; }}
                  onChange={() => setPicked(n === list.length ? picked.filter((id) => !list.some((p) => p.id === id)) : [...new Set([...picked, ...list.map((p) => p.id)])])}
                />
                <EditableText as="h2" value={sec.name} onSave={(v) => renameSection(sec.id, v)} />
                <small>{list.length}</small>
                <span className="spacer" />
                <IconButton label="새 세션" onClick={() => onNew(sec.id)}><PlusIcon /></IconButton>
                <IconButton label="섹션 삭제" danger onClick={() => onAsk({ message: `'${sec.name}' 섹션을 지울까요? 안의 세션 ${list.length}개도 목록에서 사라집니다. (폴더의 파일은 남습니다)`, yes: '삭제', onYes: () => deleteSection(sec.id) })}><TrashIcon /></IconButton>
              </header>

              <ul>
                {list.map((p) => (
                  <li key={p.id} className={picked.includes(p.id) ? 'on' : ''}>
                    <input type="checkbox" aria-label={`${p.name} 선택`} checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                    <EditableText className="stitle" value={p.name} onSave={(v) => renameSession(p.id, v)} />
                    <small className="meta">{running.includes(p.id) ? '작업 중' : `${PHASE_NAME[p.phase]} · ${day(p.updatedAt)}`}</small>
                    <select className="mover" value="" title="다른 섹션으로 옮기기" onChange={(e) => e.target.value && moveSession(p.id, e.target.value)}>
                      <option value="">이동</option>
                      {data.sections.filter((x) => x.id !== sec.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                    <span className="rowtools"><IconButton label="세션 삭제" danger onClick={() => onAsk({ message: `'${p.name}' 세션을 목록에서 지울까요? 폴더의 파일은 남습니다.`, yes: '삭제', onYes: () => { deleteSession(p.id); setPicked((x) => x.filter((i) => i !== p.id)); } })}><TrashIcon /></IconButton></span>
                  </li>
                ))}
                {list.length === 0 && <li className="none">세션이 없습니다. 위의 +로 만드세요.</li>}
              </ul>
            </section>
          );
        })}

        {adding && (
          <section className="section">
            <header>
              <input className="inlineedit" autoFocus placeholder="섹션 이름 (예: 스터디)"
                onBlur={(e) => { if (e.target.value.trim()) addSection(e.target.value); setAdding(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = ''; e.currentTarget.blur(); } }} />
            </header>
          </section>
        )}
        {data.sections.length === 0 && !adding && <p className="empty">위의 +로 섹션을 추가하세요. (예: 프로젝트, 스터디, 과제)</p>}
      </div>
    </div>
  );
}
