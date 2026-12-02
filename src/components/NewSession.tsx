import { useState } from 'react';
import { findPath, titleFrom, useStore } from '../store';
import { pickFolder } from '../lib/bridge';
import { STARTERS } from '../lib/profiles';
import { IconButton, PlusIcon } from './Icons';

/** 새 세션: 프롬프트를 적으면 제목이 만들어지고, 하던 폴더가 있으면 경로를 적거나 골라 연결한다. */
export function NewSessionDialog({ sectionId, close }: { sectionId: string; close: () => void }) {
  const { data, createSession, addSection } = useStore();
  const [section, setSection] = useState(sectionId);
  const [newSec, setNewSec] = useState<string | null>(null); // null 이면 선택 상자, 문자열이면 새 섹션 이름 입력 중
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [folder, setFolder] = useState('');
  const [cont, setCont] = useState(true);
  const [busy, setBusy] = useState(false);

  const linked = folder || findPath(prompt);
  const autoTitle = titleFrom(prompt, linked);
  const ok = prompt.trim().length > 0 || !!folder;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    await createSession({ sectionId: section, title, prompt, folder: folder || undefined, continuePrev: cont });
    close();
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form className="modal wide" onSubmit={submit}>
        <h3>새 세션</h3>

        <label className="fieldlabel">무엇을 할까요?</label>
        <textarea autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="하고 싶은 일을 적으세요. 기존 작업물의 폴더 경로를 같이 적어도 됩니다. (예: C:\work\myapp 에서 로그인 버그부터 고치고 싶어요)" />
        <div className="starter">
          {STARTERS.map((t) => <button type="button" key={t.title} className="chip" onClick={() => setPrompt((p) => (p.trim() ? p : t.prompt))}>{t.title}</button>)}
        </div>

        <label className="fieldlabel">기존 작업물이 있다면 선택해 주세요</label>
        <div className="pathrow">
          <input readOnly value={folder} placeholder="기존 작업 폴더 (없으면 비워 두세요)" />
          <button type="button" onClick={async () => { const d = await pickFolder(); if (d) setFolder(d); }}>선택</button>
          {folder && <button type="button" onClick={() => setFolder('')}>해제</button>}
        </div>
        {linked && (
          <label className="chk"><input type="checkbox" checked={cont} onChange={(e) => setCont(e.target.checked)} /> 이전 Claude 대화도 이어가기</label>
        )}

        <div className="row2">
          <div>
            <label className="fieldlabel">제목</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={prompt.trim() || folder ? autoTitle : '비우면 프롬프트에서 만듭니다'} />
          </div>
          <div>
            <label className="fieldlabel">섹션</label>
            {newSec === null ? (
              <div className="secpick">
                <select value={section} onChange={(e) => setSection(e.target.value)}>
                  {data.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <IconButton label="섹션 추가" onClick={() => setNewSec('')}><PlusIcon /></IconButton>
              </div>
            ) : (
              <input
                autoFocus value={newSec} placeholder="새 섹션 이름" onChange={(e) => setNewSec(e.target.value)}
                onBlur={() => { if (newSec.trim()) setSection(addSection(newSec)); setNewSec(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); }
                  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setNewSec(null); }
                }}
              />
            )}
          </div>
        </div>

        <div className="actions"><button type="button" onClick={close}>취소</button><button className="primary" type="submit" disabled={!ok || busy}>시작</button></div>
      </form>
    </div>
  );
}
