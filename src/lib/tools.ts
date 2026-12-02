export interface ToolUse {
  tool: string;
  label: string;
  detail?: string;
  /** 하위 에이전트(직원)가 한 일이면 그 위임의 tool_use id */
  parent?: string;
}

const base = (p: unknown) => String(p ?? '').split(/[\\/]/).pop() ?? '';
const clip = (s: unknown, n = 140) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n);

/** 모델이 쓴 도구를 화면에 보일 한 줄로. 도구 이름은 Claude 기준(Write · Edit · Bash …)으로 통일한다. */
export function describeTool(name: string, input: Record<string, unknown>): ToolUse {
  switch (name) {
    case 'Write': return { tool: name, label: `${base(input.file_path)} 만들기`, detail: String(input.file_path ?? '') };
    case 'Edit': return { tool: name, label: `${base(input.file_path)} 고치기`, detail: String(input.file_path ?? '') };
    case 'Read': return { tool: name, label: `${base(input.file_path)} 읽기` };
    case 'Glob': case 'Grep': return { tool: name, label: `파일 찾기: ${clip(input.pattern, 60)}` };
    case 'Bash': return { tool: name, label: `실행: ${clip(input.command, 200)}`, detail: String(input.command ?? '') };
    case 'WebFetch': return { tool: name, label: `웹 읽기: ${clip(input.url, 80)}` };
    case 'WebSearch': return { tool: name, label: `웹 검색: ${clip(input.query, 80)}` };
    default: return { tool: name, label: name };
  }
}
