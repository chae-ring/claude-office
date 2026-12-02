import { useStore } from '../store';
import { openPath } from '../lib/bridge';

export function Settings({ close, theme, setTheme }: { close: () => void; theme: string; setTheme: (t: string) => void }) {
  const { claude, data, settings, setSettings } = useStore();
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
            {claude?.installed ? `연결됨 · Claude Code ${claude.version}` : 'Claude Code 를 찾지 못했습니다. 설치하고 로그인하면 사용할 수 있습니다.'}
          </p>
        </section>

        <section>
          <h4>토큰</h4>
          <label className="opt">
            <input type="checkbox" checked={settings.saver} onChange={(e) => setSettings({ saver: e.target.checked })} />
            <span><b>절약 모드</b><small>노력 수준을 낮추고, 답을 짧게 하고, 요청 한 번에 쓸 수 있는 비용을 $0.5 로 제한합니다.</small></span>
          </label>
          <label className="opt">
            <input type="checkbox" checked={settings.team} onChange={(e) => setSettings({ team: e.target.checked })} />
            <span><b>팀 병렬 작업</b><small>큰 일은 역할별 하위 에이전트로 나눠 동시에 처리합니다. 빨라지지만 토큰을 훨씬 더 씁니다.</small></span>
          </label>
        </section>

        <section>
          <h4>저장 위치</h4>
          <p className="faint">문서\ClaudeOffice · 프로젝트 {data.projects.length}개. 결과 파일은 projects 폴더에 있습니다.</p>
          <button onClick={() => void openPath()}>폴더 열기</button>
        </section>

        <div className="actions"><button className="primary" onClick={close}>닫기</button></div>
      </div>
    </div>
  );
}
