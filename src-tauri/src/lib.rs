use serde::Serialize;
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::{Component, Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::ipc::Channel;
use tauri::{Manager, State};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[derive(Default)]
struct Runs(Mutex<HashMap<String, Arc<Mutex<Child>>>>);

#[derive(Serialize)]
struct ClaudeStatus {
    installed: bool,
    version: String,
}

#[derive(Serialize)]
struct Entry {
    path: String,
    is_dir: bool,
    size: u64,
    /** 마지막 수정 시각 (유닉스 초) */
    modified: u64,
}

fn data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app.path().document_dir().map_err(|e| e.to_string())?;
    let dir = base.join("ClaudeOffice");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// 모델 CLI. Windows 에서 npm 으로 깔린 codex · gemini 는 .cmd 로 실행한다.
fn agent_cmd(provider: &str) -> Result<Command, String> {
    let name = match provider {
        "claude" => "claude",
        "codex" => if cfg!(windows) { "codex.cmd" } else { "codex" },
        "gemini" => if cfg!(windows) { "gemini.cmd" } else { "gemini" },
        other => return Err(format!("알 수 없는 모델: {other}")),
    };
    let mut c = Command::new(name);
    #[cfg(windows)]
    c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    Ok(c)
}

/// 상대 경로만 허용한다 (`..` · 절대 경로 · 드라이브 접두어 거부).
fn safe_join(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let p = Path::new(rel);
    if p.components().any(|c| !matches!(c, Component::Normal(_))) {
        return Err(format!("허용되지 않는 경로: {rel}"));
    }
    Ok(root.join(p))
}

/// 프로젝트 폴더: 상대 경로면 데이터 폴더 안, 절대 경로면 사용자가 고른 기존 폴더(가져온 프로젝트).
fn project_dir(app: &tauri::AppHandle, project: &str) -> Result<PathBuf, String> {
    let p = Path::new(project);
    if p.is_absolute() {
        return if p.is_dir() { Ok(p.to_path_buf()) } else { Err(format!("폴더를 찾을 수 없습니다: {project}")) };
    }
    safe_join(&data_dir(app)?, project)
}

#[tauri::command]
fn agent_status(provider: String) -> ClaudeStatus {
    let Ok(mut cmd) = agent_cmd(&provider) else { return ClaudeStatus { installed: false, version: String::new() } };
    match cmd.arg("--version").output() {
        Ok(o) if o.status.success() => ClaudeStatus {
            installed: true,
            version: String::from_utf8_lossy(&o.stdout).trim().to_string(),
        },
        _ => ClaudeStatus { installed: false, version: String::new() },
    }
}

#[tauri::command]
fn load_state(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let f = data_dir(&app)?.join("office.json");
    match std::fs::read_to_string(&f) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_state(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    let tmp = dir.join("office.json.tmp");
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, dir.join("office.json")).map_err(|e| e.to_string()) // 쓰다 끊겨도 기존 파일이 남는다
}

/// 프로젝트 폴더를 만들고 절대 경로를 돌려준다.
#[tauri::command]
fn ensure_project_dir(app: tauri::AppHandle, project: String) -> Result<String, String> {
    let dir = project_dir(&app, &project)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.to_string_lossy().into_owned())
}

fn walk(root: &Path, dir: &Path, depth: u32, out: &mut Vec<Entry>) {
    if depth > 4 || out.len() >= 600 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    let mut items: Vec<_> = rd.flatten().collect();
    items.sort_by_key(|e| e.file_name());
    for e in items {
        let name = e.file_name().to_string_lossy().into_owned();
        if matches!(name.as_str(), "node_modules" | ".git" | "target" | ".claude" | "__pycache__") {
            continue;
        }
        let Ok(meta) = e.metadata() else { continue };
        let rel = e.path().strip_prefix(root).unwrap_or(&e.path()).to_string_lossy().replace('\\', "/");
        let modified = meta.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0);
        out.push(Entry { path: rel, is_dir: meta.is_dir(), size: meta.len(), modified });
        if meta.is_dir() {
            walk(root, &e.path(), depth + 1, out);
        }
    }
}

#[tauri::command]
fn list_files(app: tauri::AppHandle, project: String) -> Result<Vec<Entry>, String> {
    let root = project_dir(&app, &project)?;
    let mut out = Vec::new();
    walk(&root, &root, 0, &mut out);
    Ok(out)
}

#[tauri::command]
fn read_text(app: tauri::AppHandle, project: String, path: String) -> Result<String, String> {
    let root = project_dir(&app, &project)?;
    let f = safe_join(&root, &path)?;
    let meta = std::fs::metadata(&f).map_err(|e| e.to_string())?;
    if meta.len() > 400_000 {
        return Err("파일이 너무 커서 미리볼 수 없습니다.".into());
    }
    let bytes = std::fs::read(&f).map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// 첨부 파일을 세션 폴더의 attachments/ 에 저장하고 상대 경로를 돌려준다. 같은 이름이 있으면 번호를 붙인다.
#[tauri::command]
fn save_attachment(app: tauri::AppHandle, project: String, name: String, data: String) -> Result<String, String> {
    use base64::Engine;
    let bytes = base64::engine::general_purpose::STANDARD.decode(data.as_bytes()).map_err(|e| e.to_string())?;
    if bytes.len() > 25 * 1024 * 1024 {
        return Err("파일이 너무 큽니다 (최대 25MB).".into());
    }
    let clean: String = Path::new(&name)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default()
        .chars()
        .map(|c| if "<>:\"/\\|?*".contains(c) || c.is_control() { '_' } else { c })
        .collect();
    let clean = if clean.trim().is_empty() { "file".to_string() } else { clean };
    let root = project_dir(&app, &project)?;
    let dir = root.join("attachments");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let (stem, ext) = match clean.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() => (s.to_string(), format!(".{e}")),
        _ => (clean.clone(), String::new()),
    };
    let mut target = dir.join(&clean);
    let mut n = 2;
    while target.exists() {
        target = dir.join(format!("{stem}-{n}{ext}"));
        n += 1;
    }
    std::fs::write(&target, bytes).map_err(|e| e.to_string())?;
    let file = target.file_name().map(|f| f.to_string_lossy().into_owned()).unwrap_or(clean);
    Ok(format!("attachments/{file}"))
}

/// 그림 파일을 data URL 로 읽는다 (미리보기용).
#[tauri::command]
fn read_data_url(app: tauri::AppHandle, project: String, path: String) -> Result<String, String> {
    use base64::Engine;
    let root = project_dir(&app, &project)?;
    let f = safe_join(&root, &path)?;
    let mime = match f.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref() {
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("svg") => "image/svg+xml",
        _ => return Err("그림 파일이 아닙니다.".into()),
    };
    let meta = std::fs::metadata(&f).map_err(|e| e.to_string())?;
    if meta.len() > 10 * 1024 * 1024 {
        return Err("그림이 너무 커서 미리볼 수 없습니다.".into());
    }
    let bytes = std::fs::read(&f).map_err(|e| e.to_string())?;
    Ok(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
}

/// 웹 주소를 기본 브라우저로 연다. http · https 만 허용한다.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) || url.contains(char::is_whitespace) {
        return Err("열 수 없는 주소입니다.".into());
    }
    Command::new("explorer").arg(&url).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

/// 앱 안에 끼워 넣는 브라우저. 미리보기 영역 위에 겹쳐 그려지고, 사용자가 직접 조작할 수 있다(로그인 등).
/// 같은 브라우저를 Claude 가 CDP 로 조작하므로, 하는 일이 그대로 미리보기에 보인다.
const BROWSER: &str = "browser";
static CDP_PORT: std::sync::OnceLock<u16> = std::sync::OnceLock::new();

fn ensure_browser(app: &tauri::AppHandle) -> Result<tauri::Webview, String> {
    if let Some(w) = app.get_webview(BROWSER) {
        return Ok(w);
    }
    let win = app.get_window("main").ok_or("메인 창을 찾을 수 없습니다")?;
    let builder = tauri::webview::WebviewBuilder::new(BROWSER, tauri::WebviewUrl::External("about:blank".parse::<tauri::Url>().map_err(|e| e.to_string())?));
    let wv = win
        .add_child(builder, tauri::LogicalPosition::new(0.0, 0.0), tauri::LogicalSize::new(8.0, 8.0))
        .map_err(|e| e.to_string())?;
    let _ = wv.hide();
    Ok(wv)
}

#[derive(Serialize)]
struct BrowserInfo {
    /** Claude 가 붙을 디버그 포트 (이 PC 안에서만 열림) */
    port: u16,
}

#[tauri::command]
fn browser_info() -> BrowserInfo {
    BrowserInfo { port: CDP_PORT.get().copied().unwrap_or(0) }
}

/// 브라우저를 주어진 영역(창 안 논리 좌표)에 보여 준다.
#[tauri::command]
async fn browser_show(app: tauri::AppHandle, x: f64, y: f64, w: f64, h: f64) -> Result<(), String> {
    let wv = ensure_browser(&app)?;
    wv.set_bounds(tauri::Rect {
        position: tauri::LogicalPosition::new(x, y).into(),
        size: tauri::LogicalSize::new(w.max(8.0), h.max(8.0)).into(),
    })
    .map_err(|e| e.to_string())?;
    wv.show().map_err(|e| e.to_string())
}

#[tauri::command]
async fn browser_hide(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(wv) = app.get_webview(BROWSER) {
        wv.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// 주소 이동 · 뒤로 · 새로고침.
#[tauri::command]
async fn browser_go(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let t = url.trim();
    let full = if t.starts_with("http://") || t.starts_with("https://") { t.to_string() } else { format!("https://{t}") };
    let parsed: tauri::Url = full.parse().map_err(|_| "열 수 없는 주소입니다.".to_string())?;
    ensure_browser(&app)?.navigate(parsed).map_err(|e| e.to_string())
}

#[tauri::command]
async fn browser_action(app: tauri::AppHandle, action: String) -> Result<(), String> {
    let js = match action.as_str() {
        "back" => "history.back()",
        "forward" => "history.forward()",
        "reload" => "location.reload()",
        _ => return Err("알 수 없는 동작".into()),
    };
    ensure_browser(&app)?.eval(js).map_err(|e| e.to_string())
}

/// 지금 브라우저가 보고 있는 주소.
#[tauri::command]
async fn browser_url(app: tauri::AppHandle) -> Result<String, String> {
    match app.get_webview(BROWSER) {
        Some(wv) => wv.url().map(|u| u.to_string()).map_err(|e| e.to_string()),
        None => Ok("about:blank".into()),
    }
}

#[tauri::command]
fn open_path(app: tauri::AppHandle, project: Option<String>) -> Result<(), String> {
    let root = data_dir(&app)?;
    let dir = match project {
        Some(p) => project_dir(&app, &p)?,
        None => root,
    };
    #[cfg(windows)]
    Command::new("explorer").arg(dir).spawn().map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    let _ = dir;
    Ok(())
}

/// 대화 한 턴을 돈다. 프로젝트 폴더에서 일하며, 도구 범위는 프로젝트 종류가 정한다.
/// 사용자의 CLAUDE.md · 스킬 · 훅 · MCP · 설정은 읽지 않는다(--safe-mode, --setting-sources "").
#[tauri::command]
async fn run_agent(
    app: tauri::AppHandle,
    runs: State<'_, Runs>,
    run_id: String,
    provider: String,
    prompt: String,
    project: String,
    tools: String,
    allowed: String,
    append_prompt: String,
    resume: Option<String>,
    effort: String,
    max_budget: f64,
    on_line: Channel<String>,
) -> Result<i32, String> {
    let cwd = project_dir(&app, &project)?;
    std::fs::create_dir_all(&cwd).map_err(|e| e.to_string())?;

    let mut cmd = agent_cmd(&provider)?;
    let mut prompt = prompt;
    match provider.as_str() {
        "claude" => {
            cmd.args([
                "-p", "--output-format", "stream-json", "--verbose",
                "--safe-mode", "--setting-sources", "", "--permission-mode", "acceptEdits",
                "--tools",
            ])
            .arg(&tools);
            if ["low", "medium", "high"].contains(&effort.as_str()) {
                cmd.arg("--effort").arg(&effort);
            }
            if max_budget > 0.0 {
                cmd.arg("--max-budget-usd").arg(format!("{max_budget:.2}"));
            }
            if !allowed.trim().is_empty() {
                cmd.arg("--allowedTools").arg(&allowed);
            }
            if !append_prompt.trim().is_empty() {
                cmd.arg("--append-system-prompt").arg(&append_prompt);
            }
            match resume.as_deref() {
                Some("__continue__") => { cmd.arg("--continue"); } // 이 폴더에서 하던 가장 최근 Claude 대화를 잇는다
                Some(id) if !id.is_empty() => { cmd.arg("--resume").arg(id); }
                _ => {}
            }
        }
        "codex" => {
            // 시스템 프롬프트 옵션이 없어 지침을 요청 앞에 붙인다. 작업 폴더 안에서만 쓰기를 허용한다.
            cmd.arg("exec");
            match resume.as_deref() {
                Some("__continue__") => { cmd.args(["resume", "--last"]); }
                Some(id) if !id.is_empty() => { cmd.args(["resume", id]); }
                _ => {}
            }
            cmd.args(["--json", "--skip-git-repo-check", "-c", "sandbox_mode=workspace-write"]);
            if ["low", "medium", "high"].contains(&effort.as_str()) {
                cmd.arg("-c").arg(format!("model_reasoning_effort={effort}"));
            }
            cmd.arg("-");
            if !append_prompt.trim().is_empty() { prompt = format!("{append_prompt}

---
{prompt}"); }
        }
        _ => {
            // gemini: 입력은 표준 입력으로, 파일 수정은 자동 승인한다.
            cmd.args(["--output-format", "stream-json", "--approval-mode", "auto_edit", "-p", "Follow the request given on stdin."]);
            if let Some(id) = resume.as_deref() {
                if id == "__continue__" { cmd.args(["--resume", "latest"]); } else if !id.is_empty() { cmd.args(["--resume", id]); }
            }
            if !append_prompt.trim().is_empty() { prompt = format!("{append_prompt}

---
{prompt}"); }
        }
    }
    cmd.current_dir(&cwd).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(|e| format!("{provider} 를 실행하지 못했습니다: {e}"))?;
    let mut stdin = child.stdin.take().ok_or("stdin 없음")?;
    let stdout = child.stdout.take().ok_or("stdout 없음")?;
    let stderr = child.stderr.take().ok_or("stderr 없음")?;
    let child = Arc::new(Mutex::new(child));
    runs.0.lock().unwrap().insert(run_id.clone(), child.clone());

    let child2 = child.clone();
    let (code, tail) = tauri::async_runtime::spawn_blocking(move || {
        let _ = stdin.write_all(prompt.as_bytes());
        drop(stdin);
        let err_thread = std::thread::spawn(move || {
            let mut tail = String::new();
            for l in BufReader::new(stderr).lines().map_while(Result::ok) {
                tail.push_str(&l);
                tail.push('\n');
                if tail.len() > 4000 {
                    let cut = tail.len() - 4000;
                    tail = tail.chars().skip(cut).collect();
                }
            }
            tail
        });
        for l in BufReader::new(stdout).lines().map_while(Result::ok) {
            let _ = on_line.send(l);
        }
        let code = child2.lock().unwrap().wait().map(|s| s.code().unwrap_or(-1)).unwrap_or(-1);
        (code, err_thread.join().unwrap_or_default())
    })
    .await
    .map_err(|e| e.to_string())?;

    runs.0.lock().unwrap().remove(&run_id);
    if code != 0 && code != -1 {
        return Err(format!("{provider} 종료 코드 {code}: {}", tail.trim()));
    }
    Ok(code)
}

#[tauri::command]
fn cancel_agent(runs: State<'_, Runs>, run_id: String) {
    if let Some(c) = runs.0.lock().unwrap().get(&run_id) {
        let _ = c.lock().unwrap().kill();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Claude 가 앱 안의 브라우저에 붙을 수 있게 디버그 포트를 연다. 실행할 때마다 임시 포트를 쓰고 이 PC(127.0.0.1) 안에서만 열린다.
    let port = std::net::TcpListener::bind("127.0.0.1:0").ok().and_then(|l| l.local_addr().ok()).map(|a| a.port()).unwrap_or(9333);
    let _ = CDP_PORT.set(port);
    std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", format!("--remote-debugging-port={port}"));
    tauri::Builder::default()
        .setup(|app| {
            let _ = ensure_browser(app.handle()); // 숨겨 둔 채로 미리 만들어 둬야 Claude 가 바로 붙을 수 있다
            Ok(())
        })
        .plugin(tauri_plugin_dialog::init())
        .manage(Runs::default())
        .invoke_handler(tauri::generate_handler![
            agent_status, load_state, save_state, ensure_project_dir, list_files, read_text,
            open_path, open_url, save_attachment, read_data_url, run_agent, cancel_agent,
            browser_info, browser_show, browser_hide, browser_go, browser_action, browser_url
        ])
        .run(tauri::generate_context!())
        .expect("Claude Office 를 시작하지 못했습니다");
}
