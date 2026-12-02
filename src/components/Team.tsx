import { PHASES, rolesOf } from '../lib/profiles';
import type { Project } from '../types';

/** 단계 막대: 기획 → 설계 → 개발 → 테스트 → 유지보수 */
export function PhaseBar({ project }: { project: Project }) {
  const cur = PHASES.findIndex((p) => p.id === project.phase);
  return (
    <ol className="phasebar" aria-label="진행 단계">
      {PHASES.map((p, i) => (
        <li key={p.id} className={i < cur ? 'past' : i === cur ? 'now' : ''}>
          <span className="num">{i + 1}</span>
          <span>{p.name}</span>
        </li>
      ))}
    </ol>
  );
}

/** 누가 지금 무슨 일을 맡았는지. 단일 세션에서는 지금 단계의 담당이 일하는 것으로 보인다. */
export function Team({ project }: { project: Project }) {
  return (
    <div className="team">
      {rolesOf(project.kind).map((r) => {
        const s = project.staff[r.id];
        const working = s?.status === 'working';
        return (
          <div key={r.id} className={`member ${working ? 'working' : ''}`}>
            <div className="mhead">
              <b>{r.name}</b>
              <i className={`mdot ${working ? 'on' : ''}`} title={working ? '작업 중' : '대기'} />
            </div>
            <small className="mduty">{r.duty}</small>
            <p className="mtask">{working ? s?.task || '작업 중' : s?.last ? s.last : '—'}</p>
          </div>
        );
      })}
    </div>
  );
}
