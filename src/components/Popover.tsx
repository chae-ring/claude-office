import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * 앱 안에서 직접 그리는 떠 있는 상자. 윈도우 기본 목록 대신 쓴다.
 * 기준 요소 아래(공간이 모자라면 위)에 화면 고정 위치로 놓아 부모의 overflow 에 잘리지 않는다.
 */
export function Popover({ anchor, onClose, children, align = 'left', minWidth }: { anchor: HTMLElement; onClose: () => void; children: ReactNode; align?: 'left' | 'right'; minWidth?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const a = anchor.getBoundingClientRect();
    const b = box.current?.getBoundingClientRect();
    const w = b?.width ?? 0, h = b?.height ?? 0;
    let left = align === 'right' ? a.right - w : a.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = a.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, a.top - h - 6);
    setPos({ left, top });
  }, [anchor, align, children]);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key, true); };
  }, [anchor, onClose]);

  return (
    <div ref={box} className="popover" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, minWidth: Math.max(minWidth ?? 0, anchor.offsetWidth), visibility: pos ? 'visible' : 'hidden' }}>
      {children}
    </div>
  );
}
