import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { listFiles, openPath, readText, type FileEntry } from '../lib/bridge';
import { DOC_CSS, buildHtmlPreview, markdownToHtml } from '../lib/render';
import type { Project } from '../types';
import { rolesOf } from '../lib/profiles';
import { PhaseBar, Team } from './Team';

const TAG: Record<string, string> = { Write: '작성', Edit: '수정', Read: '읽기', Bash: '실행', WebFetch: '웹', WebSearch: '웹', Glob: '검색', Grep: '검색', Agent: '위임' };

/** 진행: 단계 · 담당 · 한 일을 시간순으로. */
function Feed({ project, busy }: { project: Project; busy: boolean }) {
  const items = [...project.activity].reverse();
  const tools = project.activity.filter((a) => a.kind === 'tool');
  const writes = new Set(tools.filter((a) => a.tool === 'Write' || a.tool === 'Edit').map((a) => a.detail)).size;
  const runs = tools.filter((a) => a.tool === 'Bash').length;
  const nameOf = (id?: string) => rolesOf(project.kind).find((r) => r.id === id)?.name;
  return (
    <div className="feed">
      <PhaseBar project={project} />
      <Team project={project} />
      <p className="summary">파일 {writes}개 작성·수정 · 명령 {runs}번 실행 · 요청 {project.messages.filter((m) => m.role === 'user').length}번</p>
      {busy && <div className="nowbar"><i className="ub-dot" />{items.find((a) => a.kind === 'tool')?.label ?? '작업 중'}</div>}
      {items.length === 0 && <p className="empty">아직 한 일이 없습니다. 오른쪽 대화에서 시작하세요.</p>}
      <ol className="timeline">
        {items.map((a) => (
          <li key={a.id} className={a.kind}>
            <span className="tag">{a.kind === 'tool' ? TAG[a.tool ?? ''] ?? '작업' : a.kind === 'done' ? '완료' : a.kind === 'error' ? '오류' : '기록'}</span>
            <div>
              {a.who && a.who !== 'lead' && <em className="who">{nameOf(a.who)}</em>}
              <span>{a.label}</span>
              {a.kind === 'error' && a.detail && <small className="err">{a.detail}</small>}
            </div>
            <time>{new Date(a.at).toLocaleTimeString()}</time>
          </li>
        ))}
      </ol>
    </div>
  );
}

function useFiles(project: Project, busy: boolean) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const refresh = useCallback(() => void listFiles(project.dir).then(setFiles).catch(() => setFiles([])), [project.dir]);
  useEffect(() => { refresh(); if (!busy) return; const t = setInterval(refresh, 2500); return () => clearInterval(t); }, [refresh, busy]);
  return { files, refresh };
}

/** 미리보기: 만든 화면(HTML)과 문서(마크다운)를 완성된 모습으로 본다. */
function Preview({ project, busy }: { project: Project; busy: boolean }) {
  const { files, refresh } = useFiles(project, busy);
  const pages = useMemo(() => files.filter((f) => !f.is_dir && /\.(html?|md)$/i.test(f.path)), [files]);
  const [sel, setSel] = useState<string | null>(null);
  const [doc, setDoc] = useState('');
  const [stamp, setStamp] = useState(0);
  const pick = sel && pages.some((p) => p.path === sel) ? sel : pages.find((p) => p.path === 'index.html')?.path ?? pages.find((p) => /\.html?$/i.test(p.path))?.path ?? pages.find((p) => /PROJECT\.md$/i.test(p.path))?.path ?? pages[0]?.path ?? null;

  useEffect(() => {
    if (!pick) return setDoc('');
    let live = true;
    (async () => {
      const raw = await readText(project.dir, pick);
      const html = /\.html?$/i.test(pick)
        ? await buildHtmlPreview(raw, pick, (p) => readText(project.dir, p))
        : `<!doctype html><meta charset="utf-8"><style>${DOC_CSS}</style>${markdownToHtml(raw)}`;
      if (live) setDoc(html);
    })().catch((e) => live && setDoc(`<pre>${String(e)}</pre>`));
    return () => { live = false; };
  }, [pick, project.dir, project.updatedAt, stamp]);

  return (
    <div className="previewpane">
      <div className="previewbar">
        <select value={pick ?? ''} onChange={(e) => setSel(e.target.value)} disabled={!pages.length}>
          {pages.length === 0 && <option>보여 줄 화면이나 문서가 없습니다</option>}
          {pages.map((p) => <option key={p.path} value={p.path}>{p.path}</option>)}
        </select>
        <button onClick={() => { refresh(); setStamp((x) => x + 1); }}>새로고침</button>
      </div>
      {pick ? <iframe title="미리보기" sandbox="allow-scripts" srcDoc={doc} /> : <p className="empty">HTML 화면이나 마크다운 문서가 만들어지면 여기서 볼 수 있습니다.</p>}
    </div>
  );
}

/** 파일: 프로젝트 폴더의 결과물을 원문으로. */
function Files({ project, busy }: { project: Project; busy: boolean }) {
  const { files } = useFiles(project, busy);
  const [sel, setSel] = useState<string | null>(null);
  const [body, setBody] = useState('');
  useEffect(() => { setSel(null); setBody(''); }, [project.id]);
  useEffect(() => {
    if (!sel) return;
    let live = true;
    void readText(project.dir, sel).then((t) => live && setBody(t)).catch((e) => live && setBody(String(e)));
    return () => { live = false; };
  }, [sel, project.dir, files.length, busy]);
  return (
    <div className="files">
      <div className="tree">
        <div className="treebar"><small>파일 {files.filter((f) => !f.is_dir).length}개</small><button onClick={() => void openPath(project.dir)}>폴더 열기</button></div>
        {files.length === 0 && <p className="empty">아직 파일이 없습니다.</p>}
        {files.map((f) => (
          <button key={f.path} disabled={f.is_dir} className={`node ${sel === f.path ? 'sel' : ''} ${f.is_dir ? 'dir' : ''}`} style={{ paddingLeft: 8 + (f.path.split('/').length - 1) * 14 }} onClick={() => setSel(f.path)}>
            {f.path.split('/').pop()}{f.is_dir ? '/' : ''}
          </button>
        ))}
      </div>
      <div className="preview">
        {!sel && <p className="empty">파일을 고르면 내용이 보입니다.</p>}
        {sel && <pre>{body}</pre>}
      </div>
    </div>
  );
}

export function Progress({ project }: { project: Project }) {
  const busy = useStore((s) => s.running.includes(project.id));
  const [tab, setTab] = useState<'feed' | 'preview' | 'files'>('feed');
  return (
    <section className="progress">
      <header className="panehead">
        <div className="tabs">
          <button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>진행</button>
          <button className={tab === 'preview' ? 'on' : ''} onClick={() => setTab('preview')}>미리보기</button>
          <button className={tab === 'files' ? 'on' : ''} onClick={() => setTab('files')}>파일</button>
        </div>
      </header>
      {tab === 'feed' ? <Feed project={project} busy={busy} /> : tab === 'preview' ? <Preview project={project} busy={busy} /> : <Files project={project} busy={busy} />}
    </section>
  );
}
