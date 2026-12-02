import { useRef, useState } from 'react';
import { Popover } from './Popover';

export interface Option {
  value: string;
  label: string;
}

/** 윈도우 기본 드롭박스 대신 쓰는 선택 상자. 위아래 화살표와 Enter, Esc 로도 고른다. */
export function Select({ value, options, onChange, placeholder = '선택', disabled, className = '', label }: {
  value: string; options: Option[]; onChange: (v: string) => void; placeholder?: string; disabled?: boolean; className?: string; label?: string;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const cur = options.find((o) => o.value === value);

  const show = () => { setHi(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (v: string) => { setOpen(false); onChange(v); btn.current?.focus(); };

  return (
    <>
      <button
        ref={btn} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label}
        className={`select ${open ? 'open' : ''} ${className}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return show();
            setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % Math.max(1, options.length));
          }
          if (e.key === 'Enter' && open && options[hi]) { e.preventDefault(); pick(options[hi].value); }
        }}
      >
        <span className={cur ? '' : 'ph'}>{cur?.label ?? placeholder}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && btn.current && (
        <Popover anchor={btn.current} onClose={() => setOpen(false)} minWidth={140}>
          <ul className="optlist" role="listbox">
            {options.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === value} className={`${o.value === value ? 'sel' : ''} ${i === hi ? 'hi' : ''}`}
                onMouseEnter={() => setHi(i)} onClick={() => pick(o.value)}>
                {o.label}
              </li>
            ))}
            {options.length === 0 && <li className="none">고를 항목이 없습니다</li>}
          </ul>
        </Popover>
      )}
    </>
  );
}
