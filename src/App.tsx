import { useEffect, useState } from 'react';
import { useStore } from './store';
import { UsageBar } from './components/UsageBar';
import { Chat } from './components/Chat';
import { Progress } from './components/Progress';
import { openPath } from './lib/bridge';
import { Settings } from './components/Settings';
import { NewProjectDialog } from './components/NewProject';
import { KINDS, PROFILES } from './lib/profiles';
import type { ProjectKind } from './types';

export default function App() {
  const { ready, init, data, running, deleteProject } = useStore();
  const [selId, setSelId] = useState<string | null>(null);
  const [creating, setCreating] = useState<ProjectKind | null>(null);
  const [settings, setSettings] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('co-theme') ?? 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('co-theme', theme);
  }, [theme]);
  useEffect(() => void init(), [init]);

  if (!ready) return <div className="boot">클로드 오피스를 여는 중…</div>;
  const project = data.projects.find((p) => p.id === selId) ?? data.projects[0];

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand"><b>클로드 오피스</b></div>
        <button className="settingsbtn" aria-label="설정" title="설정" onClick={() => setSettings(true)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></svg></button>
      </header>
      <div className="app">
        <aside className="sidebar">
          <div className="groups">
            {KINDS.map((k) => (
              <div key={k} className="group">
                <div className="grouphead"><span>{PROFILES[k].label}</span><button title="새 프로젝트" onClick={() => setCreating(k)}>＋</button></div>
                {data.projects.filter((p) => p.kind === k).map((p) => (
                  <button key={p.id} className={`proj ${p.id === project?.id ? 'active' : ''}`} onClick={() => setSelId(p.id)}>
                    {running.includes(p.id) && <i className="ub-dot" />}<span>{p.name}</span>
                  </button>
                ))}
                {!data.projects.some((p) => p.kind === k) && <small className="faint">{PROFILES[k].tagline}</small>}
              </div>
            ))}
          </div>
        </aside>

        {project ? (
          <>
            <div className="center">
              <header className="projhead">
                <div><span className="kindtag">{PROFILES[project.kind].label}</span><h1>{project.name}</h1>{project.goal && <p>{project.goal}</p>}</div>
                <div className="actions">
                  <button onClick={() => void openPath(project.dir)}>폴더 열기</button>
                  <button className="danger" onClick={() => confirm(`'${project.name}' 을(를) 목록에서 지울까요? 폴더의 파일은 남습니다.`) && deleteProject(project.id)}>지우기</button>
                </div>
              </header>
              <Progress project={project} />
            </div>
            <Chat project={project} />
          </>
        ) : (
          <div className="welcome">
            <h1>무엇을 맡길까요?</h1>
            <p>프로젝트를 만들면 가운데에서 진행을, 오른쪽에서 대화를 볼 수 있어요.</p>
            <div className="kindcards">
              {KINDS.map((k) => (
                <button key={k} className="kindcard" onClick={() => setCreating(k)}><b>{PROFILES[k].label}</b><span>{PROFILES[k].tagline}</span></button>
              ))}
            </div>
          </div>
        )}
      </div>
      <UsageBar />
      {settings && <Settings close={() => setSettings(false)} theme={theme} setTheme={setTheme} />}
      {creating && <NewProjectDialog kind={creating} close={() => setCreating(null)} onCreated={(id) => { setSelId(id); setCreating(null); }} />}
    </div>
  );
}
