import { useEffect, useRef, useState } from 'react';
import { browserAction, browserHide, browserShow, inTauri } from '../lib/bridge';
import { IconButton, RefreshIcon } from './Icons';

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
  const overlay = useOverlayOpen();
  const visible = inTauri && !overlay;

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

  return (
    <div className="browserpane">
      <div className="browserbar">
        <IconButton label="새로고침" onClick={() => void browserAction('reload')}><RefreshIcon /></IconButton>
      </div>
      <div ref={box} className="browserview">
        {!inTauri && <p className="empty">실제 앱에서는 이 자리에 브라우저가 나옵니다.</p>}
      </div>
    </div>
  );
}
