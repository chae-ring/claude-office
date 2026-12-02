import { useState } from 'react';
import { useStore } from '../store';
import type { Project } from '../types';

/** Claude 가 아이디, 비밀번호 같은 정보를 요청하면 뜨는 입력 창. */
export function AskDialog({ project }: { project: Project }) {
  const { answerAsk, dismissAsk } = useStore();
  const fields = project.ask ?? [];
  const [values, setValues] = useState<string[]>(() => fields.map(() => ''));
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const ready = values.every((v) => v.trim().length > 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ready) void answerAsk(project.id, values);
  };

  return (
    <div className="overlay">
      <form className="modal askform" onSubmit={submit} role="dialog" aria-label="정보 입력">
        <h3>정보가 필요해요</h3>
        <p className="faint">작업을 이어 가려면 아래 내용이 필요해요. 가려진 칸은 앱에 저장하지 않고 이번 요청에만 보내요.</p>
        {fields.map((f, i) => (
          <label key={f.label} className="askfield">
            <span className="fieldlabel">{f.label}</span>
            <span className="askinput">
              <input
                autoFocus={i === 0} autoComplete="off" spellCheck={false}
                type={f.secret && !shown[i] ? 'password' : 'text'} value={values[i]}
                onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
              />
              {f.secret && <button type="button" className="lite" onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))}>{shown[i] ? '숨기기' : '보기'}</button>}
            </span>
          </label>
        ))}
        <div className="actions">
          <button type="button" onClick={() => dismissAsk(project.id)}>나중에</button>
          <button className="primary" type="submit" disabled={!ready}>보내기</button>
        </div>
      </form>
    </div>
  );
}
