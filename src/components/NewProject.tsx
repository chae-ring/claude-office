import { useState } from 'react';
import { useStore } from '../store';
import { pickFolder } from '../lib/bridge';
import { PROFILES } from '../lib/profiles';
import type { ProjectKind } from '../types';

/** 새 프로젝트: "무엇을 만들고 싶은지" 를 먼저 적는다. 그 말로 바로 기획부터 시작한다. */
export function NewProjectDialog({ kind: first, close, onCreated }: { kind: ProjectKind; close: () => void; onCreated: (id: string) => void }) {
  const createProject = useStore((s) => s.createProject);
  const [kind, setKind] = useState(first);
  const [mode, setMode] = useState<'new' | 'import'>('new');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [dir, setDir] = useState('');
  const [cont, setCont] = useState(true);
  const p = PROFILES[kind];
  const ok = mode === 'new' ? goal.trim().length > 0 : dir.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const proj = await createProject({ kind, name, goal, importDir: mode === 'import' ? dir : undefined, continuePrev: cont });
    onCreated(proj.id);
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form className="modal wide" onSubmit={submit}>
        <h3>새 프로젝트</h3>
        <div className="kindrow">
          {(Object.keys(PROFILES) as ProjectKind[]).map((k) => (
            <button type="button" key={k} className={`kindpick ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}>{PROFILES[k].label}</button>
          ))}
        </div>
        <div className="seg">
          <button type="button" className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>새로 시작</button>
          <button type="button" className={mode === 'import' ? 'on' : ''} onClick={() => setMode('import')}>하던 프로젝트 가져오기</button>
        </div>

        {mode === 'import' && (
          <div className="importbox">
            <div className="pathrow">
              <input readOnly value={dir} placeholder="기존 프로젝트 폴더를 고르세요" />
              <button type="button" onClick={async () => { const d = await pickFolder(); if (d) setDir(d); }}>폴더 선택</button>
            </div>
            <label className="chk"><input type="checkbox" checked={cont} onChange={(e) => setCont(e.target.checked)} /> 이 폴더에서 하던 Claude 대화를 이어가기</label>
            <small className="faint">폴더 안 파일을 읽고 현황을 파악한 뒤, 어느 단계인지 정리해서 이어 갑니다. 폴더는 옮기지 않고 그 자리에서 씁니다.</small>
          </div>
        )}

        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={mode === 'import' ? '프로젝트 이름 (비우면 폴더 이름)' : '프로젝트 이름 (비우면 자동)'} />
        <label className="asklabel">{mode === 'new' ? p.ask : '이어서 하고 싶은 일이 있다면 적어 주세요 (선택)'}</label>
        <textarea autoFocus value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={mode === 'new' ? p.placeholder : '예: 로그인 버그부터 고치고 싶어요'} />
        {mode === 'new' && (
          <div className="starter">
            {p.templates.map((t) => <button type="button" key={t.title} className="chip" onClick={() => setGoal(t.prompt)}>{t.title}</button>)}
          </div>
        )}
        <small className="faint">만들면 기획 → 설계 → 개발 → 테스트 → 유지보수 순서로 팀이 이끌어 가요.</small>
        <div className="actions"><button type="button" onClick={close}>취소</button><button className="primary" type="submit" disabled={!ok}>{mode === 'new' ? '시작하기' : '가져와서 시작'}</button></div>
      </form>
    </div>
  );
}
