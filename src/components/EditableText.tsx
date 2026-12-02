import { useRef, useState } from 'react';

/** 글자를 클릭하면 그 자리에서 고친다. Enter · 바깥 클릭은 저장, Esc 는 취소. */
export function EditableText({ value, onSave, as: Tag = 'span', className = '' }: { value: string; onSave: (v: string) => void; as?: 'span' | 'h1' | 'h2'; className?: string }) {
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);

  if (editing) {
    return (
      <input
        className={`inlineedit ${className}`}
        autoFocus
        defaultValue={value}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => { if (!cancelled.current) onSave(e.target.value); cancelled.current = false; setEditing(false); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
          if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur(); }
        }}
      />
    );
  }
  return <Tag className={`editable ${className}`} title="클릭해서 이름 바꾸기" onClick={() => setEditing(true)}>{value}</Tag>;
}
