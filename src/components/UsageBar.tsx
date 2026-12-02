import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { providerName } from '../lib/settings';

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));
const KIND: Record<string, string> = { five_hour: '5시간', seven_day: '주간', seven_day_opus: '주간 Opus', overage: '초과분' };

function resetText(resetsAt?: number): string {
  if (!resetsAt) return '';
  const s = Math.max(0, resetsAt - Date.now() / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간 ${m}분 뒤 초기화` : `${m}분 뒤 초기화`;
}

/**
 * 하단 사용량 표시줄. 앱 셸에 항상 붙어 있다 — 작업 중에도, 모달이 떠 있을 때도,
 * 한가할 때도 사라지지 않는다 (조건부 렌더링 금지).
 */
export function UsageBar() {
  const { data, session, rateLimits, running, agents, settings } = useStore();
  const me = agents[settings.provider];
  const name = providerName(settings.provider);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  const busy = data.projects.filter((p) => running.includes(p.id));
  const total = data.usage.inputTokens + data.usage.outputTokens;
  const limits = settings.provider === 'claude' ? Object.values(rateLimits) : [];

  return (
    <footer className={`usagebar ${busy.length ? 'busy' : ''}`} role="status" aria-live="polite">
      <div className="ub-state">
        <i className="ub-dot" />
        {busy.length ? <b>작업 중 · {busy.map((p) => p.name).join(', ')}</b> : <span>{me && !me.installed ? `${name} 없음` : `${name} 대기 중`}</span>}
      </div>
      <div className="ub-limits">
        {limits.length === 0 && <span className="ub-dim">{settings.provider === 'claude' ? '한도 정보는 첫 실행 뒤에 표시됩니다' : `${name} 는 한도를 표시하지 않습니다`}</span>}
        {limits.map((l) => {
          const pct = Math.round((l.utilization ?? 0) * 100);
          return (
            <span key={l.kind} className="ub-limit" title={resetText(l.resetsAt)}>
              {KIND[l.kind] ?? l.kind}
              <span className="ub-track"><span style={{ width: `${pct}%` }} className={pct > 85 ? 'hot' : ''} /></span>
              {l.utilization == null ? l.status : `${pct}%`}
            </span>
          );
        })}
      </div>
      <div className="ub-nums">
        <span>이번 실행 <b>{fmt(session.tokens)}</b> 토큰 · ${session.costUsd.toFixed(3)}</span>
        <span className="ub-dim">누적 {fmt(total)} · ${data.usage.costUsd.toFixed(2)} · {data.usage.runs}회</span>
      </div>
    </footer>
  );
}
