import { useStore } from '../store';
import { openPath } from '../lib/bridge';

export function Settings({ close, theme, setTheme }: { close: () => void; theme: string; setTheme: (t: string) => void }) {
  const { claude, data } = useStore();
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal settings" role="dialog" aria-label="설정">
        <h3>설정</h3>

        <section>
          <h4>화면</h4>
          <div className="seg">
            <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>밝게</button>
            <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>어둡게</button>
          </div>
        </section>

        <section>
          <h4>Claude</h4>
          <p className={claude?.installed ? 'ok' : 'err'}>
            {claude?.installed ? `연결됨 · Claude Code ${claude.version}` : 'Claude Code 를 찾지 못했어요. 설치하고 로그인하면 실제로 일을 시킬 수 있어요.'}
          </p>
        </section>

        <section>
          <h4>저장 위치</h4>
          <p className="faint">문서\ClaudeOffice — 프로젝트 {data.projects.length}개, 결과 파일은 projects 폴더에 있어요.</p>
          <button onClick={() => void openPath()}>폴더 열기</button>
        </section>

        <div className="actions"><button className="primary" onClick={close}>닫기</button></div>
      </div>
    </div>
  );
}
