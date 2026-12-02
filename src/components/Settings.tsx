import { useState } from 'react';
import { useStore } from '../store';
import { inTauri, openPath } from '../lib/bridge';
import { PROVIDERS, type Provider } from '../lib/settings';

const TABS = [
  { id: 'look', name: '화면' },
  { id: 'model', name: '모델' },
  { id: 'work', name: '작업 방식' },
  { id: 'store', name: '저장' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export function Settings({ close, theme, setTheme }: { close: () => void; theme: string; setTheme: (t: string) => void }) {
  const { agents, data, settings, setSettings } = useStore();
  const [tab, setTab] = useState<Tab>('look');
  const notClaude = settings.provider !== 'claude';

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal settings" role="dialog" aria-label="설정">
        <nav className="setnav">
          <h3>설정</h3>
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.name}</button>
          ))}
        </nav>

        <div className="setbody">
          {tab === 'look' && (
            <section>
              <h4>테마</h4>
              <div className="themes">
                {[{ id: 'light', name: '밝게' }, { id: 'dark', name: '어둡게' }].map((t) => (
                  <button key={t.id} className={`theme ${t.id} ${theme === t.id ? 'on' : ''}`} onClick={() => setTheme(t.id)}>
                    <span className="swatch"><i /><i /><i /></span>
                    <b>{t.name}</b>
                  </button>
                ))}
              </div>
            </section>
          )}

          {tab === 'model' && (
            <section>
              <h4>일을 맡길 모델</h4>
              <p className="faint">내 PC에 깔려 로그인된 도구로 일해요. 모델을 바꿔도 세션과 파일은 그대로예요.</p>
              <div className="models">
                {PROVIDERS.map((p) => {
                  const st = agents[p.id];
                  const usable = !!st?.installed || !inTauri;
                  const on = settings.provider === p.id;
                  return (
                    <button
                      key={p.id} disabled={!usable} className={`model ${on ? 'on' : ''}`}
                      onClick={() => setSettings({ provider: p.id as Provider })}
                    >
                      <span className="radio" />
                      <span className="mbody">
                        <b>{p.name}<small>{p.vendor}</small></b>
                        <span>{p.note}</span>
                      </span>
                      <em className={st?.installed ? 'ok' : ''}>{st?.installed ? st.version.split('\n')[0] : inTauri ? '설치되지 않음' : '미리보기'}</em>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {tab === 'work' && (
            <section>
              <h4>토큰</h4>
              <label className="opt">
                <input type="checkbox" checked={settings.saver} onChange={(e) => setSettings({ saver: e.target.checked })} />
                <span><b>절약 모드</b><small>{notClaude ? '노력 수준을 낮춰 일합니다.' : '노력 수준을 낮추고, 답을 짧게 하고, 요청 한 번에 쓸 수 있는 비용을 $0.5 로 제한합니다.'}</small></span>
              </label>
              <label className={`opt ${notClaude ? 'off' : ''}`}>
                <input type="checkbox" disabled={notClaude} checked={settings.team && !notClaude} onChange={(e) => setSettings({ team: e.target.checked })} />
                <span><b>팀 병렬 작업</b><small>{notClaude ? 'Claude 에서만 쓸 수 있어요.' : '큰 일은 역할별 하위 에이전트로 나눠 동시에 처리합니다. 빨라지지만 토큰을 훨씬 더 씁니다.'}</small></span>
              </label>
            </section>
          )}

          {tab === 'store' && (
            <section>
              <h4>저장 위치</h4>
              <p className="faint">문서\ClaudeOffice · 세션 {data.projects.length}개. 새 세션의 결과 파일은 projects 폴더에 있고, 연결한 폴더는 그 자리에서 작업해요.</p>
              <button onClick={() => void openPath()}>폴더 열기</button>
            </section>
          )}

          <div className="actions"><button className="primary" onClick={close}>닫기</button></div>
        </div>
      </div>
    </div>
  );
}
