import { PHASES, rolesOf } from '../lib/profiles';
import type { Project } from '../types';

/** 단계 막대: 기획 → 설계 → 개발 → 테스트 → 유지보수 */
export function PhaseBar({ project }: { project: Project }) {
  const cur = PHASES.findIndex((p) => p.id === project.phase);
  return (
    <ol className="phasebar" aria-label="진행 단계">
      {PHASES.map((p, i) => (
        <li key={p.id} className={i < cur ? 'past' : i === cur ? 'now' : ''}>
          <i>{i < cur ? '✓' : i + 1}</i>
          <span>{p.name}</span>
        </li>
      ))}
    </ol>
  );
}

/** 팀 카드: 누가 지금 무슨 일을 맡았는지 한눈에. */
export function Team({ project }: { project: Project }) {
  return (
    <div className="team">
      {rolesOf(project.kind).map((r) => {
        const s = project.staff[r.id];
        const working = s?.status === 'working';
        return (
          <div key={r.id} className={`member ${working ? 'working' : ''}`}>
            <div className="mhead">
              <span className="micon">{r.icon}</span>
              <div><b>{r.name}</b><small>{r.duty}</small></div>
              <i className={`mdot ${working ? 'on' : ''}`} title={working ? '일하는 중' : '대기'} />
            </div>
            <p className="mtask">{working ? s?.task || '일하는 중…' : s?.last ? `방금: ${s.last}` : '대기 중'}</p>
            {s && s.actions > 0 && <small className="mcount">이번 요청에서 {s.actions}번 작업</small>}
          </div>
        );
      })}
    </div>
  );
}
