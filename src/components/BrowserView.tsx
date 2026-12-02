import { useEffect, useRef, useState } from 'react';
import { browserAction, browserGo, browserHide, browserShow, browserUrl, inTauri } from '../lib/bridge';
import { BackIcon, ChevronIcon, IconButton, RefreshIcon } from './Icons';

/** 모달이나 떠 있는 목록이 열려 있는지. 앱 안 브라우저는 화면 맨 위에 겹쳐 그려지므로 그동안 가려야 한다. */
function useOverlayOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setOpen(!!document.querySelector('.overlay, .popover'));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return open;
}

/**
 * 미리보기 안의 브라우저. 실제 브라우저(WebView2)가 이 영역 위에 겹쳐 그려지고,
 * 사용자가 직접 조작할 수 있다(로그인 등). Claude 가 하는 브라우저 작업도 같은 화면에 나온다.
 */
export function BrowserView() {
  const box = useRef<HTMLDivElement>(null);
  const typing = useRef(false);
  const [url, setUrl] = useState('');
  const [draft, setDraft] = useState('');
  const overlay = useOverlayOpen();
  const blank = !url || url === 'about:blank';
  const visible = inTauri && !overlay && !blank;

  // 지금 보고 있는 주소를 따라간다 (Claude 가 이동해도 바뀐다)
  useEffect(() => {
    if (!inTauri) return;
    let dead = false;
    const poll = () => void browserUrl().then((u) => { if (dead) return; setUrl(u); if (!typing.current) setDraft(u === 'about:blank' ? '' : u); }).catch(() => {});
    poll();
    const id = setInterval(poll, 1000);
    return () => { dead = true; clearInterval(id); };
  }, []);

  // 브라우저를 이 영역 위치에 맞춘다
  useEffect(() => {
    if (!visible) { void browserHide(); return; }
    let last = '';
    const sync = () => {
      const el = box.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
      if (key === last) return;
      last = key;
      void browserShow(r.x, r.y, r.width, r.height);
    };
    sync();
    const id = setInterval(sync, 250);
    const ro = new ResizeObserver(sync);
    if (box.current) ro.observe(box.current);
    window.addEventListener('resize', sync);
    return () => { clearInterval(id); ro.disconnect(); window.removeEventListener('resize', sync); void browserHide(); };
  }, [visible]);

  const go = () => { const t = draft.trim(); if (t) void browserGo(t).then(() => setUrl(t)); };

  return (
    <div className="browserpane">
      <div className="browserbar">
        <IconButton label="뒤로" onClick={() => void browserAction('back')}><BackIcon /></IconButton>
        <IconButton label="앞으로" onClick={() => void browserAction('forward')}><ChevronIcon /></IconButton>
        <IconButton label="새로고침" onClick={() => void browserAction('reload')}><RefreshIcon /></IconButton>
        <input
          className="addr" value={draft} placeholder="주소를 입력하세요" spellCheck={false}
          onFocus={() => { typing.current = true; }}
          onBlur={() => { typing.current = false; }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) go(); }}
        />
        <button onClick={go} disabled={!draft.trim()}>이동</button>
      </div>
      <div ref={box} className="browserview">
        {blank && (
          <p className="empty">
            열려 있는 페이지가 없습니다.<br />
            {inTauri ? '주소를 입력하거나, 브라우저가 필요한 일을 시키면 여기에 열립니다. 로그인도 이 화면에서 직접 하면 돼요.' : '실제 앱에서는 이 자리에 브라우저가 나옵니다.'}
          </p>
        )}
      </div>
    </div>
  );
}
