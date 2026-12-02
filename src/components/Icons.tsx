import type { ReactNode } from 'react';

/** 선 아이콘: 글자색(currentColor)을 따라가서 테마와 색감이 맞는다. */
const svg = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

export const PlusIcon = () => svg(<path d="M12 5v14M5 12h14" />);
export const TrashIcon = () => svg(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />);
export const FolderIcon = () => svg(<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />);

export function IconButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" className={`iconbtn ${danger ? 'danger' : ''}`} title={label} aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}
export const ListIcon = () => svg(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />);
export const BackIcon = () => svg(<path d="M15 5l-7 7 7 7" />);
export const ChevronIcon = () => svg(<path d="M9 5l7 7-7 7" />);
export const ClipIcon = () => svg(<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />);
export const CloseIcon = () => svg(<path d="M6 6l12 12M18 6L6 18" />);
export const GearIcon = () => svg(<><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></>);
export const RefreshIcon = () => svg(<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" />);
