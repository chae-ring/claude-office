import { useState } from 'react';
import { useStore } from '../store';
import { PHASES } from '../lib/profiles';
import type { Ask } from './Confirm';

const PHASE_NAME = Object.fromEntries(PHASES.map((p) => [p.id, p.name]));
const day = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });

/** 시작 화면: 섹션별 세션 목록에서 오늘 할 작업을 고르고 작업 창으로 들어간다. */
export function Home({ onNew, onAsk }: { onNew: (sectionId: string) => void; onAsk: (a: Ask) => void }) {
  const { data, running, startWork, addSection, renameSection, deleteSection, moveSession } = useStore();
  const [picked, setPicked] = useState<string[]>(data.today);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const ids = picked.filter((id) => data.projects.some((p) => p.id === id));

  return (
    <div className="home">
      <div className="homehead">
        <div>
          <h1>오늘 할 작업</h1>
          <p>작업할 세션을 고르고 시작하세요. 섹션은 직접 나눌 수 있습니다.</p>
        </div>
        <button onClick={() => setAdding(true)}>섹션 추가</button>
      </div>

      <div className="sections">
        {data.sections.map((sec) => {
          const list = data.projects.filter((p) => p.sectionId === sec.id);
          const all = list.length > 0 && list.every((p) => picked.includes(p.id));
          return (
            <section key={sec.id} className="section">
              <header>
                {editing === sec.id ? (
                  <input
                    className="secname" autoFocus defaultValue={sec.name}
                    onBlur={(e) => { renameSection(sec.id, e.target.value); setEditing(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(null); }}
                  />
                ) : (
                  <h2 onDoubleClick={() => setEditing(sec.id)} title="더블클릭해서 이름 바꾸기">{sec.name}</h2>
                )}
                <small>{list.length}개</small>
                <span className="spacer" />
                {list.length > 0 && <button className="lite" onClick={() => setPicked(all ? picked.filter((id) => !list.some((p) => p.id === id)) : [...new Set([...picked, ...list.map((p) => p.id)])])}>{all ? '선택 해제' : '모두 선택'}</button>}
                <button className="lite" onClick={() => setEditing(sec.id)}>이름</button>
                <button className="lite danger" onClick={() => onAsk({ message: `'${sec.name}' 섹션을 지울까요? 안의 세션 ${list.length}개도 목록에서 사라집니다. (폴더의 파일은 남습니다)`, yes: '삭제', onYes: () => deleteSection(sec.id) })}>삭제</button>
              </header>

              <ul>
                {list.map((p) => (
                  <li key={p.id} className={picked.includes(p.id) ? 'on' : ''}>
                    <label>
                      <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                      <span className="stitle">{p.name}</span>
                    </label>
                    <small>{running.includes(p.id) ? '작업 중' : `${PHASE_NAME[p.phase]} · ${day(p.updatedAt)}`}</small>
                    <select className="mover" value="" title="다른 섹션으로 옮기기" onChange={(e) => e.target.value && moveSession(p.id, e.target.value)}>
                      <option value="">이동</option>
                      {data.sections.filter((x) => x.id !== sec.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                  </li>
                ))}
                {list.length === 0 && <li className="none">세션이 없습니다</li>}
              </ul>
              <button className="addrow" onClick={() => onNew(sec.id)}>새 세션</button>
            </section>
          );
        })}

        {adding && (
          <section className="section">
            <header>
              <input className="secname" autoFocus placeholder="섹션 이름 (예: 스터디)" onBlur={(e) => { if (e.target.value.trim()) addSection(e.target.value); setAdding(false); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setAdding(false); }} />
            </header>
          </section>
        )}
        {data.sections.length === 0 && !adding && <p className="empty">섹션을 추가해서 세션을 나눠 보세요. (예: 프로젝트, 스터디, 과제)</p>}
      </div>

      <footer className="startbar">
        <span>{ids.length === 0 ? '작업할 세션을 고르세요' : `${ids.length}개 선택`}</span>
        <button className="primary" disabled={ids.length === 0} onClick={() => startWork(ids)}>작업 시작</button>
      </footer>
    </div>
  );
}
