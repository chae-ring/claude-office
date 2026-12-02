import { useEffect, useState } from 'react';
import { useStore } from './store';
import { UsageBar } from './components/UsageBar';
import { Chat } from './components/Chat';
import { Progress } from './components/Progress';
import { openPath } from './lib/bridge';
import { KINDS, PROFILES } from './lib/profiles';
import type { ProjectKind } from './types';

export default function App() {
  const { ready, init, data, claude, running, createProject, deleteProject } = useStore();
  const [selId, setSelId] = useState<string | null>(null);
  const [creating, setCreating] = useState<ProjectKind | null>(null);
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
      <div className="app">
        <aside className="sidebar">
          <div className="brand"><span className="mark">✱</span><div><b>클로드 오피스</b><small>일을 맡기는 곳</small></div></div>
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
          <div className="sidefoot">
            <div className={`engine ${claude?.installed ? 'ok' : 'bad'}`}>{claude?.installed ? `Claude Code ${claude.version}` : 'Claude Code 를 찾지 못했어요 — 미리보기 모드'}</div>
            <div className="row">
              <button onClick={() => void openPath()}>데이터 폴더</button>
              <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '밝게' : '어둡게'}</button>
            </div>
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
      {creating && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCreating(null)}>
          <form className="modal" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const p = await createProject(creating, String(f.get('name')), String(f.get('goal')));
            setSelId(p.id);
            setCreating(null);
          }}>
            <h3>새 {PROFILES[creating].label} 프로젝트</h3>
            <input name="name" required autoFocus placeholder="프로젝트 이름" />
            <textarea name="goal" placeholder="목표 (선택) — 예: 매일 아침 AI 뉴스를 모아 정리" />
            <div className="actions"><button type="button" onClick={() => setCreating(null)}>취소</button><button className="primary" type="submit">만들기</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
