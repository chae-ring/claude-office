import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { browserUrl, inTauri, listFiles, openPath, openUrl, readDataUrl, readText, type FileEntry } from '../lib/bridge';
import { DOC_CSS, buildHtmlPreview, markdownToHtml } from '../lib/render';
import { buildJournal, defaultPreview, firstUrl, previewCandidates } from '../lib/journal';
import type { Project } from '../types';
import { Team } from './Team';
import { Select } from './Select';
import { ChevronIcon } from './Icons';
import { BrowserView } from './BrowserView';


const TAG: Record<string, string> = { Write: '작성', Edit: '수정', Read: '읽기', Bash: '실행', WebFetch: '웹', WebSearch: '웹', Glob: '검색', Grep: '검색', Agent: '위임' };
const STATUS: Record<string, string> = { running: '진행 중', done: '완료', error: '오류', stopped: '중지됨' };
const time = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** 진행 = 업무일지: 요청마다 한 일을 묶어 보여 준다. 화살표로 펼치면 정리한 내용과 세부 내역이 나온다. */
function Journal({ project, busy }: { project: Project; busy: boolean }) {
  const team = useStore((s) => s.settings.team && s.settings.provider === 'claude');
  const entries = useMemo(() => buildJournal(project.activity, busy), [project.activity, busy]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { setOpen({}); }, [project.id]);

  return (
    <div className="feed">
      {team && <Team project={project} />}
      {entries.length === 0 && <p className="empty">아직 한 일이 없습니다. 오른쪽 대화에서 시작하세요.</p>}
      <ol className="journal">
        {entries.map((e, i) => {
          const isOpen = open[e.key] ?? i === 0;
          return (
            <li key={e.key} className={`jentry ${e.status} ${isOpen ? 'open' : ''}`}>
              <button className="jhead" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [e.key]: !isOpen })}>
                <span className="chev"><ChevronIcon /></span>
                <span className="jtitle">{e.title}</span>
                <span className="jstate">{e.status === 'running' && <i className="ub-dot" />}{STATUS[e.status]}</span>
              </button>
              <div className="jsub">
                <time>{time(e.at)}</time>
                {e.files.length > 0 && <span>파일 {e.files.length}개</span>}
                {e.runs > 0 && <span>명령 {e.runs}번</span>}
                {e.steps.length > 0 && !e.files.length && !e.runs && <span>작업 {e.steps.length}건</span>}
              </div>
              {isOpen && (
                <div className="jbody">
                  {e.summary && <p className="jsummary">{e.summary}</p>}
                  {e.status === 'running' && !e.summary && <p className="jsummary dim">{e.steps.at(-1)?.label ?? '작업 중'}</p>}
                  {e.files.length > 0 && <p className="jfiles">{e.files.map((f) => <code key={f}>{f}</code>)}</p>}
                  {e.steps.length > 0 && (
                    <ol className="jsteps">
                      {e.steps.map((a) => (
                        <li key={a.id}>
                          <span className="tag">{TAG[a.tool ?? ''] ?? '작업'}</span>
                          <span className="jlabel">{a.label}</span>
                          <time>{new Date(a.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time>
                        </li>
                      ))}
                    </ol>
                  )}
                  {e.steps.length === 0 && !e.summary && e.status !== 'running' && <p className="jsummary dim">기록된 작업이 없습니다.</p>}
                </div>
              )}
            </li>
          );
        })}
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

const isImage = (p: string) => /\.(png|jpe?g|gif|webp|svg)$/i.test(p);

/** 미리보기: 작업의 결과물(글, 화면, 그림)을 완성된 모습으로. output/ 의 가장 최근 것부터 보여 준다. */
function Preview({ project, busy }: { project: Project; busy: boolean }) {
  const { files, refresh } = useFiles(project, busy);
  const list = useMemo(() => previewCandidates(files), [files]);
  const [sel, setSel] = useState<string | null>(null);
  const [doc, setDoc] = useState('');
  const [shot, setShot] = useState<string | null>(null); // 그림 결과물 (실시간 화면 포함)
  const [link, setLink] = useState<string | null>(null);
  const [stamp, setStamp] = useState(0);
  const focus = useStore((s) => s.browserFocus);
  // 앱 브라우저에 열린 페이지가 있으면 그 화면을 바로 보여 준다 (로그인, 자동화 등). 없으면 결과물 파일.
  const [hasPage, setHasPage] = useState(false);
  useEffect(() => {
    if (!inTauri) return;
    let dead = false;
    const poll = () => void browserUrl().then((u) => { if (!dead) setHasPage(!!u && u !== 'about:blank'); }).catch(() => {});
    poll();
    const id = setInterval(poll, 1000);
    return () => { dead = true; clearInterval(id); };
  }, []);
  const inBrowser = hasPage && !sel;
  const pick = inBrowser ? null : sel && list.some((p) => p.path === sel) ? sel : defaultPreview(list);
  const pickMod = list.find((p) => p.path === pick)?.modified ?? 0; // 파일이 바뀌면(자동화가 화면을 새로 저장하면) 다시 읽는다

  useEffect(() => { setSel(null); }, [project.id]);
  useEffect(() => { if (focus) setSel(null); }, [focus]);
  useEffect(() => {
    if (!pick) { setDoc(''); setShot(null); setLink(null); return; }
    let live = true;
    (async () => {
      if (isImage(pick)) {
        const src = await readDataUrl(project.dir, pick);
        if (live) { setLink(null); setShot(src); }
        return;
      }
      const raw = await readText(project.dir, pick);
      const html = /\.html?$/i.test(pick)
        ? await buildHtmlPreview(raw, pick, (p) => readText(project.dir, p))
        : `<!doctype html><meta charset="utf-8"><style>${DOC_CSS}</style>${markdownToHtml(raw)}`;
      if (live) { setShot(null); setLink(firstUrl(raw)); setDoc(html); }
    })().catch((e) => live && setDoc(`<pre>${String(e)}</pre>`));
    return () => { live = false; };
  }, [pick, pickMod, project.dir, project.updatedAt, stamp]);

  return (
    <div className="previewpane">
      {!inBrowser && <div className="previewbar">
        <Select className="grow" value={pick ?? ''} placeholder="보여 줄 결과물이 없습니다" options={list.map((p) => ({ value: p.path, label: p.path }))} onChange={setSel} />
        {busy && pick && isImage(pick) && <span className="livetag"><i className="ub-dot" />실시간</span>}
        {link && <button onClick={() => void openUrl(link)} title={link}>게시된 곳 열기</button>}
        <button onClick={() => { refresh(); setStamp((x) => x + 1); }}>새로고침</button>
      </div>}
      {inBrowser ? <BrowserView /> : pick && shot ? <div className="shotpane"><img src={shot} alt={pick} /></div> : pick ? <iframe title="미리보기" sandbox="allow-scripts" srcDoc={doc} /> : <p className="empty">작업 결과물(글, 화면, 그림)이 만들어지면 여기서 볼 수 있습니다.</p>}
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
  const focus = useStore((s) => s.browserFocus);
  const focusBrowser = useStore((s) => s.focusBrowser);
  useEffect(() => { if (focus) setTab('preview'); }, [focus]);

  // 작업 중 앱 브라우저가 새 주소로 가면 미리보기로 불러온다
  useEffect(() => {
    if (!busy || !inTauri) return;
    let dead = false;
    let last = '';
    const id = setInterval(() => void browserUrl().then((u) => { if (!dead && u && u !== 'about:blank' && u !== last) { if (last) focusBrowser(); last = u; } }).catch(() => {}), 1500);
    void browserUrl().then((u) => { if (!last) last = u; }).catch(() => {});
    return () => { dead = true; clearInterval(id); };
  }, [busy, focusBrowser]);
  return (
    <section className="progress">
      <header className="panehead">
        <div className="tabs">
          <button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>진행</button>
          <button className={tab === 'preview' ? 'on' : ''} onClick={() => setTab('preview')}>미리보기</button>
          <button className={tab === 'files' ? 'on' : ''} onClick={() => setTab('files')}>파일</button>
        </div>
      </header>
      {tab === 'feed' ? <Journal project={project} busy={busy} /> : tab === 'preview' ? <Preview project={project} busy={busy} /> : <Files project={project} busy={busy} />}
    </section>
  );
}
