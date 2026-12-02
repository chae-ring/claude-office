import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store';
import { listFiles, openPath, readText, type FileEntry } from '../lib/bridge';
import type { Project } from '../types';
import { rolesOf } from '../lib/profiles';
import { PhaseBar, Team } from './Team';

const ICON: Record<string, string> = { Write: '📝', Edit: '✏️', Read: '📖', Bash: '⚙️', WebFetch: '🌐', WebSearch: '🔎', Glob: '🗂️', Grep: '🗂️' };

/** 진행 탭: 지금 Claude 가 무엇을 하고 있는지 시간순으로. */
function Feed({ project, busy }: { project: Project; busy: boolean }) {
  const items = [...project.activity].reverse();
  const tools = project.activity.filter((a) => a.kind === 'tool');
  const writes = new Set(tools.filter((a) => a.tool === 'Write' || a.tool === 'Edit').map((a) => a.detail)).size;
  const runs = tools.filter((a) => a.tool === 'Bash').length;
  return (
    <div className="feed">
      <PhaseBar project={project} />
      <Team project={project} />
      <div className="stats">
        <div><b>{writes}</b><small>만든·고친 파일</small></div>
        <div><b>{runs}</b><small>실행한 명령</small></div>
        <div><b>{project.messages.filter((m) => m.role === 'user').length}</b><small>요청</small></div>
      </div>
      {busy && <div className="nowbar"><i className="ub-dot" /> 작업 중 — {items.find((a) => a.kind === 'tool')?.label ?? '생각하는 중'}</div>}
      {items.length === 0 && <p className="empty">아직 한 일이 없어요. 오른쪽 대화에서 시작해 보세요.</p>}
      <ol className="timeline">
        {items.map((a) => (
          <li key={a.id} className={a.kind}>
            <span className="ico">{a.kind === 'tool' ? ICON[a.tool ?? ''] ?? '•' : a.kind === 'done' ? '✅' : a.kind === 'error' ? '⚠️' : '💬'}</span>
            <div>{a.who && a.who !== 'lead' && <em className="who">{rolesOf(project.kind).find((r) => r.id === a.who)?.name}</em>}<span>{a.label}</span>{a.kind === 'error' && a.detail && <small className="err">{a.detail}</small>}</div>
            <time>{new Date(a.at).toLocaleTimeString()}</time>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 파일 탭: 프로젝트 폴더의 결과물 보기. */
function Files({ project, busy }: { project: Project; busy: boolean }) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const refresh = useCallback(() => void listFiles(project.dir).then(setFiles).catch(() => setFiles([])), [project.dir]);
  useEffect(() => { refresh(); if (!busy) return; const t = setInterval(refresh, 2500); return () => clearInterval(t); }, [refresh, busy]);
  useEffect(() => { setSel(null); setBody(''); }, [project.id]);
  useEffect(() => {
    if (!sel) return;
    let live = true;
    void readText(project.dir, sel).then((t) => live && setBody(t)).catch((e) => live && setBody(String(e)));
    return () => { live = false; };
  }, [sel, project.dir, files.length, busy]);

  const isHtml = sel?.toLowerCase().endsWith('.html');
  return (
    <div className="files">
      <div className="tree">
        <div className="treebar"><small>{files.filter((f) => !f.is_dir).length}개 파일</small><button onClick={() => void openPath(project.dir)}>폴더 열기</button></div>
        {files.length === 0 && <p className="empty">아직 파일이 없어요.</p>}
        {files.map((f) => (
          <button key={f.path} disabled={f.is_dir} className={`node ${sel === f.path ? 'sel' : ''} ${f.is_dir ? 'dir' : ''}`} style={{ paddingLeft: 8 + (f.path.split('/').length - 1) * 14 }} onClick={() => setSel(f.path)}>
            {f.is_dir ? '📁' : '📄'} {f.path.split('/').pop()}
          </button>
        ))}
      </div>
      <div className="preview">
        {!sel && <p className="empty">파일을 고르면 내용이 보여요.</p>}
        {sel && (isHtml ? <iframe title={sel} sandbox="" srcDoc={body} /> : <pre>{body}</pre>)}
      </div>
    </div>
  );
}

export function Progress({ project }: { project: Project }) {
  const busy = useStore((s) => s.running.includes(project.id));
  const [tab, setTab] = useState<'feed' | 'files'>('feed');
  return (
    <section className="progress">
      <header className="panehead">
        <div className="tabs">
          <button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>진행</button>
          <button className={tab === 'files' ? 'on' : ''} onClick={() => setTab('files')}>결과 파일</button>
        </div>
      </header>
      {tab === 'feed' ? <Feed project={project} busy={busy} /> : <Files project={project} busy={busy} />}
    </section>
  );
}
