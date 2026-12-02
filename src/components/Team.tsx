import { rolesOf } from '../lib/profiles';
import type { Project } from '../types';

/** 누가 지금 무슨 일을 맡았는지. 단일 세션에서는 지금 단계의 담당이 일하는 것으로 보인다. */
export function Team({ project }: { project: Project }) {
  return (
    <div className="team">
      {rolesOf().map((r) => {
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
