import { useEffect, useState } from 'react';
import { useStore } from './store';
import { UsageBar } from './components/UsageBar';
import { Chat } from './components/Chat';
import { Progress } from './components/Progress';
import { Home } from './components/Home';
import { Settings } from './components/Settings';
import { NewSessionDialog } from './components/NewSession';
import { Confirm, type Ask } from './components/Confirm';
import { AskDialog } from './components/AskDialog';
import { EditableText } from './components/EditableText';
import { BackIcon, FolderIcon, IconButton, PlusIcon, TrashIcon } from './components/Icons';
import { openPath } from './lib/bridge';

export default function App() {
  const { ready, init, data, running, view, activeId, goHome, openSession, deleteSession, renameSession } = useStore();
  const [newIn, setNewIn] = useState<string | null>(null); // 새 세션을 만들 섹션 id
  const [settings, setSettings] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('co-theme') ?? 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('co-theme', theme);
  }, [theme]);
  useEffect(() => { void init(); }, [init]);

  if (!ready) return <div className="boot">Claude Office 를 여는 중…</div>;

  const today = data.today.map((id) => data.projects.find((p) => p.id === id)).filter((p) => !!p);
  const project = today.find((p) => p.id === activeId) ?? today[0];
  const sectionName = (id: string) => data.sections.find((s) => s.id === id)?.name ?? '';
  const inWork = view === 'work' && !!project;

  return (
    <div className="shell">
      <header className="topbar">
        {inWork
          ? <IconButton label="처음 화면으로" onClick={goHome}><BackIcon /></IconButton>
          : <div className="brand"><b>Claude Office</b></div>}
        <span className="spacer" />
        <button className="settingsbtn" aria-label="설정" title="설정" onClick={() => setSettings(true)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></svg>
        </button>
      </header>

      {inWork ? (
        <div className="app">
          <aside className="sidebar">
            <div className="grouphead"><span>오늘 작업</span><IconButton label="새 세션" onClick={() => setNewIn(project.sectionId)}><PlusIcon /></IconButton></div>
            <div className="groups">
              {today.map((p) => (
                <button key={p.id} className={`proj ${p.id === project.id ? 'active' : ''}`} onClick={() => openSession(p.id)}>
                  {running.includes(p.id) && <i className="ub-dot" />}
                  <span>{p.name}</span>
                  <small>{sectionName(p.sectionId)}</small>
                </button>
              ))}
            </div>
          </aside>
          <div className="center">
            <header className="projhead">
              <div><span className="kindtag">{sectionName(project.sectionId)}</span><EditableText as="h1" value={project.name} onSave={(v) => renameSession(project.id, v)} />{project.imported && <p className="path">{project.dir}</p>}</div>
              <div className="actions">
                <IconButton label="폴더 열기" onClick={() => void openPath(project.dir)}><FolderIcon /></IconButton>
                <IconButton label="세션 삭제" danger onClick={() => setAsk({ message: `'${project.name}' 세션을 목록에서 지울까요? 폴더의 파일은 남습니다.`, yes: '삭제', onYes: () => deleteSession(project.id) })}><TrashIcon /></IconButton>
              </div>
            </header>
            <Progress project={project} />
          </div>
          <Chat project={project} />
        </div>
      ) : (
        <Home onNew={setNewIn} onAsk={setAsk} />
      )}

      <UsageBar />
      {settings && <Settings close={() => setSettings(false)} theme={theme} setTheme={setTheme} />}
      {inWork && project.ask?.length ? <AskDialog key={`${project.id}:${project.ask.map((f) => f.label).join('|')}`} project={project} /> : null}
      {ask && <Confirm ask={ask} close={() => setAsk(null)} />}
      {newIn && <NewSessionDialog sectionId={newIn} close={() => setNewIn(null)} />}
    </div>
  );
}
