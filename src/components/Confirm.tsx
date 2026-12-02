export interface Ask {
  message: string;
  yes: string;
  onYes: () => void;
}

/** 앱 안 확인 창. 웹뷰의 window.confirm 은 멈추거나 뜨지 않을 수 있어 쓰지 않는다. */
export function Confirm({ ask, close }: { ask: Ask; close: () => void }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" role="alertdialog" aria-label="확인">
        <p className="confirmtext">{ask.message}</p>
        <div className="actions">
          <button autoFocus onClick={close}>취소</button>
          <button className="primary" onClick={() => { close(); ask.onYes(); }}>{ask.yes}</button>
        </div>
      </div>
    </div>
  );
}
