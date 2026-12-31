use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::time::Duration;
use tokio::process::Command;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MuseCliStatus {
    pub available: bool,
    pub path: String,
    pub version: String,
    pub has_cookies: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiImageRequest {
    pub provider: String, // "pollinations" | "openai" | "gemini" | "stability" | "muse_cli"
    pub prompt: String,
    pub aspect_ratio: Option<String>, // "16:9" | "1:1" | "4:3" | "9:16"
    pub openai_api_key: Option<String>,
    pub openai_model: Option<String>,
    pub gemini_api_key: Option<String>,
    pub gemini_model: Option<String>,
    pub gemini_paid_api_key: Option<String>,
    pub gemini_paid_model: Option<String>,
    pub stability_api_key: Option<String>,
    pub pollinations_api_key: Option<String>,
    pub muse_cli_path: Option<String>,
    pub muse_cli_args: Option<String>,
    pub muse_browser_auth: Option<bool>,
    pub muse_browser: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiImageResult {
    pub data_url: String,
    pub provider: String,
    pub used_prompt: Option<String>,
}

fn dimensions_for_aspect(aspect: &str) -> (u32, u32) {
    match aspect {
        "1:1" => (1024, 1024),
        "4:3" => (1024, 768),
        "3:2" => (1536, 1024),
        "2:3" => (1024, 1536),
        "9:16" => (768, 1344),
        _ => (1280, 720), // 16:9 default for YouTube banners
    }
}

fn openai_size_for_aspect(aspect: &str, _model: &str) -> &'static str {
    match aspect {
        "1:1" => "1024x1024",
        "2:3" | "9:16" => "1024x1536",
        _ => "1536x1024",
    }
}

fn guess_mime_from_bytes(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        "image/jpeg"
    } else if bytes.len() > 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        "image/webp"
    } else {
        "image/png"
    }
}

fn format_provider_error(provider_label: &str, is_paid: bool, status: reqwest::StatusCode, body: &str) -> String {
    let lower = body.to_lowercase();
    let is_billing_issue = lower.contains("insufficient_quota")
        || lower.contains("billing")
        || lower.contains("hard_limit")
        || lower.contains("credit")
        || lower.contains("payment")
        || lower.contains("balance");
    let is_quota_or_rate = status.as_u16() == 429
        || is_billing_issue
        || lower.contains("resource_exhausted")
        || lower.contains("exceeded your current quota")
        || lower.contains("rate limit")
        || lower.contains("too many requests");

    if is_paid && is_billing_issue {
        return format!("{} 결제 정보가 등록되지 않았거나 잔액·사용 한도가 초과되었습니다. 결제 상태를 확인한 뒤 다시 시도해 주세요.", provider_label);
    }
    if is_paid && is_quota_or_rate {
        return format!("{} 요청 한도 또는 결제 한도를 초과했습니다. 결제 상태와 사용량을 확인한 뒤 다시 시도해 주세요.", provider_label);
    }
    if is_quota_or_rate {
        return "무료 사용량이 초과되었습니다. 잠시 후 다시 시도하거나 설정에서 다른 AI 모델·도구를 선택해 주세요.".to_string();
    }
    if status.as_u16() == 401 || status.as_u16() == 403 {
        return format!("{} 인증에 실패했습니다. 설정에서 API Key를 확인해 주세요.", provider_label);
    }
    format!("{} 오류 ({}): {}", provider_label, status, body.chars().take(240).collect::<String>())
}

fn contains_hangul(input: &str) -> bool {
    input.chars().any(|c| {
        matches!(c, '\u{AC00}'..='\u{D7AF}' | '\u{1100}'..='\u{11FF}' | '\u{3130}'..='\u{318F}')
    })
}

async fn translate_ko_to_en(client: &reqwest::Client, text: &str) -> String {
    if !contains_hangul(text) {
        return text.to_string();
    }
    let ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

    // 1) Google Translate public endpoint
    let g_url = format!(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q={}",
        url_encode(text)
    );
    if let Ok(resp) = client.get(&g_url).header("User-Agent", ua).send().await {
        if resp.status().is_success() {
            if let Ok(json) = resp.json::<serde_json::Value>().await {
                if let Some(segments) = json[0].as_array() {
                    let translated: String = segments
                        .iter()
                        .filter_map(|seg| seg[0].as_str())
                        .collect::<Vec<_>>()
                        .join("");
                    let trimmed = translated.trim();
                    if !trimmed.is_empty() && !contains_hangul(trimmed) {
                        return trimmed.to_string();
                    }
                }
            }
        }
    }

    // 2) Fallback: MyMemory free translation API
    let mm_url = format!(
        "https://api.mymemory.translated.net/get?q={}&langpair=ko|en",
        url_encode(text)
    );
    if let Ok(resp) = client.get(&mm_url).header("User-Agent", ua).send().await {
        if resp.status().is_success() {
            if let Ok(json) = resp.json::<serde_json::Value>().await {
                if let Some(t) = json["responseData"]["translatedText"].as_str() {
                    let trimmed = t.trim();
                    if !trimmed.is_empty() && !contains_hangul(trimmed) {
                        return trimmed.to_string();
                    }
                }
            }
        }
    }

    text.to_string()
}

fn to_data_url(bytes: &[u8]) -> String {
    let mime = guess_mime_from_bytes(bytes);
    format!("data:{};base64,{}", mime, BASE64.encode(bytes))
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 3);
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push('%');
                out.push_str(&format!("{:02X}", b));
            }
        }
    }
    out
}

fn parse_trailing_json(stdout: &str) -> Option<serde_json::Value> {
    let trimmed = stdout.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Ok(v) = serde_json::from_str::<serde_json::Value>(trimmed) {
        return Some(v);
    }
    let lines: Vec<&str> = trimmed.lines().collect();
    for i in (0..lines.len()).rev() {
        let cand = lines[i..].join("\n");
        let cand_t = cand.trim();
        if !cand_t.starts_with('{') && !cand_t.starts_with('[') {
            continue;
        }
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(cand_t) {
            return Some(v);
        }
    }
    None
}

fn enhanced_path_env() -> String {
    let existing = std::env::var("PATH").unwrap_or_default();
    let mut parts: Vec<String> = Vec::new();
    if let Some(home) = dirs::home_dir() {
        for rel in [".local/bin", ".npm-global/bin", ".cargo/bin", ".volta/bin", ".nvm/versions/node"] {
            let p = home.join(rel);
            if p.exists() {
                parts.push(p.to_string_lossy().to_string());
            }
        }
    }
    for sys in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"] {
        if std::path::Path::new(sys).exists() {
            parts.push(sys.to_string());
        }
    }
    if !existing.is_empty() {
        parts.push(existing);
    }
    parts.join(if cfg!(windows) { ";" } else { ":" })
}

fn resolve_executable(bin: &str) -> String {
    let p = std::path::Path::new(bin);
    if p.is_absolute() && p.exists() {
        return bin.to_string();
    }
    let sep = if cfg!(windows) { ';' } else { ':' };
    for dir in enhanced_path_env().split(sep) {
        let candidate = std::path::Path::new(dir).join(bin);
        if candidate.is_file() {
            return candidate.to_string_lossy().to_string();
        }
        #[cfg(target_os = "windows")]
        {
            for ext in ["cmd", "exe", "bat"] {
                let c = std::path::Path::new(dir).join(format!("{}.{}", bin, ext));
                if c.is_file() {
                    return c.to_string_lossy().to_string();
                }
            }
        }
    }
    bin.to_string()
}

fn muse_cookies_path() -> PathBuf {
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".config")
        .join("muse-cli")
        .join("cookies.txt")
}

fn has_hatch_sess_cookie(raw: &str) -> bool {
    raw.contains("hatch_sess=") || raw.contains("\thatch_sess\t") || raw.contains("\"hatch_sess\"")
}

fn read_has_muse_cookies() -> bool {
    std::fs::read_to_string(muse_cookies_path())
        .map(|raw| has_hatch_sess_cookie(&raw))
        .unwrap_or(false)
}

fn resolve_muse_bin(custom_path: Option<&str>) -> String {
    let raw = custom_path
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "muse")
        .unwrap_or("muse-cli");
    let p = std::path::Path::new(raw);
    if p.is_absolute() && p.is_file() {
        return raw.to_string();
    }
    if let Some(home) = dirs::home_dir() {
        let candidates = if cfg!(windows) {
            vec![
                home.join(".local").join("bin").join("muse-cli.exe"),
                home.join("AppData").join("Local").join("Programs").join("muse-cli").join("muse-cli.exe"),
            ]
        } else {
            vec![
                home.join(".local").join("bin").join("muse-cli"),
                PathBuf::from("/opt/homebrew/bin/muse-cli"),
                PathBuf::from("/usr/local/bin/muse-cli"),
            ]
        };
        for c in candidates {
            if c.is_file() {
                return c.to_string_lossy().to_string();
            }
        }
    }
    resolve_executable(raw)
}

fn collect_media_files(dir: &std::path::Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_media_files(&path, out);
        } else if path.is_file() {
            if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                let lower = ext.to_lowercase();
                if matches!(lower.as_str(), "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif") {
                    out.push(path);
                }
            }
        }
    }
}

#[tauri::command]
pub async fn check_muse_cli(cli_path: Option<String>) -> Result<MuseCliStatus, String> {
    let has_cookies = read_has_muse_cookies();
    let bin = resolve_muse_bin(cli_path.as_deref());

    let output = Command::new(&bin)
        .env("PATH", enhanced_path_env())
        .arg("--version")
        .output()
        .await;
    match output {
        Ok(out) if out.status.success() => {
            let ver = String::from_utf8_lossy(&out.stdout).trim().to_string();
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            Ok(MuseCliStatus {
                available: true,
                path: bin,
                version: if !ver.is_empty() { ver } else { err },
                has_cookies,
            })
        }
        Ok(out) => {
            let ver = String::from_utf8_lossy(&out.stderr).trim().to_string();
            Ok(MuseCliStatus {
                available: true,
                path: bin,
                version: ver,
                has_cookies,
            })
        }
        Err(_) => Ok(MuseCliStatus {
            available: false,
            path: bin,
            version: String::new(),
            has_cookies,
        }),
    }
}

#[tauri::command]
pub async fn save_muse_cli_cookies(cookie_input: String) -> Result<String, String> {
    let trimmed = cookie_input.trim();
    if trimmed.is_empty() {
        return Err("쿠키 값 또는 hatch_sess 값을 입력해주세요.".to_string());
    }
    let normalized = if trimmed.contains('=') {
        trimmed.to_string()
    } else {
        format!("hatch_sess={}", trimmed)
    };
    if !has_hatch_sess_cookie(&normalized) {
        return Err("유효한 hatch_sess 쿠키 값이 필요합니다.".to_string());
    }
    let path = muse_cookies_path();
    if let Some(parent) = path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("쿠키 폴더 생성 실패: {}", e))?;
    }
    tokio::fs::write(&path, format!("{}\n", normalized))
        .await
        .map_err(|e| format!("쿠키 저장 실패: {}", e))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600));
    }
    Ok("Muse CLI 쿠키를 저장했습니다.".to_string())
}

#[tauri::command]
pub async fn install_muse_cli(package_name: Option<String>) -> Result<MuseCliStatus, String> {
    let raw_pkg = package_name
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "muse-cli".to_string());
    let pkg = if raw_pkg == "muse-ai-cli" {
        "muse-cli".to_string()
    } else {
        raw_pkg
    };
    if pkg.contains(char::is_whitespace) || pkg.starts_with('-') {
        return Err("올바르지 않은 패키지 이름입니다.".to_string());
    }
    let path_env = enhanced_path_env();
    let mut errors: Vec<String> = Vec::new();

    // 1) uv tool install (recommended isolated Python CLI installer)
    let uv_bin = resolve_executable(if cfg!(windows) { "uv.exe" } else { "uv" });
    if let Ok(out) = Command::new(&uv_bin)
        .env("PATH", &path_env)
        .args(["tool", "install", &pkg])
        .output()
        .await
    {
        if out.status.success() {
            return check_muse_cli(None).await;
        }
        let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
        if !msg.is_empty() {
            errors.push(format!("uv: {}", msg.chars().take(120).collect::<String>()));
        }
    }

    // 2) pipx install (isolated Python CLI installer)
    let pipx_bin = resolve_executable(if cfg!(windows) { "pipx.exe" } else { "pipx" });
    if let Ok(out) = Command::new(&pipx_bin)
        .env("PATH", &path_env)
        .args(["install", &pkg])
        .output()
        .await
    {
        if out.status.success() {
            return check_muse_cli(None).await;
        }
        let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
        if !msg.is_empty() {
            errors.push(format!("pipx: {}", msg.chars().take(120).collect::<String>()));
        }
    }

    // 3) pip3 install --user (with PEP 668 --break-system-packages fallback)
    let pip_bin = resolve_executable(if cfg!(windows) { "pip.exe" } else { "pip3" });
    if let Ok(out) = Command::new(&pip_bin)
        .env("PATH", &path_env)
        .args(["install", "--user", &pkg])
        .output()
        .await
    {
        if out.status.success() {
            return check_muse_cli(None).await;
        }
        let stderr = String::from_utf8_lossy(&out.stderr).to_string();
        if stderr.contains("externally-managed-environment") {
            if let Ok(out2) = Command::new(&pip_bin)
                .env("PATH", &path_env)
                .args(["install", "--user", "--break-system-packages", &pkg])
                .output()
                .await
            {
                if out2.status.success() {
                    return check_muse_cli(None).await;
                }
                let msg2 = String::from_utf8_lossy(&out2.stderr).trim().to_string();
                if !msg2.is_empty() {
                    errors.push(format!("pip3: {}", msg2.chars().take(160).collect::<String>()));
                }
            }
        } else if !stderr.trim().is_empty() {
            errors.push(format!("pip3: {}", stderr.trim().chars().take(160).collect::<String>()));
        }
    }

    // 4) npm fallback (in case user enters a custom npm package name)
    let npm_bin = resolve_executable(if cfg!(windows) { "npm.cmd" } else { "npm" });
    if let Ok(out) = Command::new(&npm_bin)
        .env("PATH", &path_env)
        .args(["install", "-g", &pkg])
        .output()
        .await
    {
        if out.status.success() {
            return check_muse_cli(None).await;
        }
        let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
        if !msg.is_empty() {
            errors.push(format!("npm: {}", msg.chars().take(160).collect::<String>()));
        }
    }

    if errors.is_empty() {
        Err("설치에 필요한 uv / pipx / pip3 / npm을 찾을 수 없습니다.".to_string())
    } else {
        Err(format!("설치 실패 ({}): {}", pkg, errors.join(" | ")))
    }
}

#[tauri::command]
pub async fn login_muse_cli(
    cli_path: Option<String>,
    browser: Option<String>,
) -> Result<String, String> {
    let bin = resolve_muse_bin(cli_path.as_deref());
    let browser_arg = browser
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "default")
        .unwrap_or("auto");

    let output = Command::new(&bin)
        .env("PATH", enhanced_path_env())
        .args(["auth", "export", "--browser", browser_arg])
        .output()
        .await
        .map_err(|e| format!("muse-cli 쿠키 가져오기 실행 실패 ({}): {}", bin, e))?;

    if read_has_muse_cookies() {
        return Ok("브라우저에서 Muse AI 로그인 쿠키를 가져왔습니다.".to_string());
    }
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let combined = format!("{}\n{}", stderr, stdout).trim().to_string();
    let lower = combined.to_lowercase();
    if lower.contains("no muse.ai login") || lower.contains("could not read a muse.ai login") || lower.contains("hatch_sess") {
        return Err("Chrome·Brave·Firefox에 muse.ai 로그인 기록이 없습니다. 해당 브라우저에서 muse.ai에 로그인 후 다시 시도하거나, 아래 입력칸에 hatch_sess 쿠키 값을 붙여넣어 저장해주세요.".to_string());
    }
    Err(format!("브라우저 쿠키 가져오기 실패: {}", combined.chars().take(280).collect::<String>()))
}

#[tauri::command]
pub async fn generate_ai_image(request: AiImageRequest) -> Result<AiImageResult, String> {
    let prompt = request.prompt.trim().to_string();
    if prompt.is_empty() {
        return Err("프롬프트를 입력해주세요.".to_string());
    }
    let aspect = request.aspect_ratio.as_deref().unwrap_or("16:9");
    let (width, height) = dimensions_for_aspect(aspect);

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|e| format!("HTTP 클라이언트 생성 실패: {}", e))?;

    match request.provider.as_str() {
        "pollinations" => {
            let final_prompt = translate_ko_to_en(&client, &prompt).await;
            let url = format!(
                "https://image.pollinations.ai/prompt/{}?width={}&height={}&nologo=true&model=flux",
                url_encode(&final_prompt),
                width,
                height
            );
            let mut req = client.get(&url);
            if let Some(key) = request.pollinations_api_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                req = req.bearer_auth(key);
            }
            let resp = req
                .send()
                .await
                .map_err(|e| format!("Pollinations API 요청 실패: {}", e))?;
            if !resp.status().is_success() {
                let status = resp.status();
                let body = resp.text().await.unwrap_or_default();
                return Err(format_provider_error("Pollinations", false, status, &body));
            }
            let bytes = resp.bytes().await.map_err(|e| format!("이미지 수신 실패: {}", e))?;
            if bytes.is_empty() {
                return Err("빈 이미지 응답을 받았습니다.".to_string());
            }
            Ok(AiImageResult {
                data_url: to_data_url(&bytes),
                provider: "pollinations".to_string(),
                used_prompt: Some(final_prompt),
            })
        }
        "openai" => {
            let api_key = request
                .openai_api_key
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "OpenAI API Key를 설정 창(AI 이미지 생성 탭)에서 입력해주세요.".to_string())?;
            let raw_model = request
                .openai_model
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("gpt-image-2.6-sunburst");
            let model = if raw_model.starts_with("dall-e") || raw_model.starts_with("gpt-image-1") {
                "gpt-image-2.6-sunburst"
            } else {
                raw_model
            };
            let size = openai_size_for_aspect(aspect, model);
            let final_prompt = if prompt.contains(aspect) {
                prompt.clone()
            } else {
                format!("{} (aspect ratio {})", prompt, aspect)
            };

            let body = serde_json::json!({
                "model": model,
                "prompt": final_prompt,
                "n": 1,
                "size": size,
            });

            let resp = client
                .post("https://api.openai.com/v1/images/generations")
                .bearer_auth(api_key)
                .json(&body)
                .send()
                .await
                .map_err(|e| format!("OpenAI API 요청 실패: {}", e))?;
            if !resp.status().is_success() {
                let status = resp.status();
                let err_text = resp.text().await.unwrap_or_default();
                return Err(format_provider_error("OpenAI", true, status, &err_text));
            }
            let json: serde_json::Value = resp.json().await.map_err(|e| format!("응답 파싱 실패: {}", e))?;
            if let Some(b64) = json["data"][0]["b64_json"].as_str() {
                return Ok(AiImageResult {
                    data_url: format!("data:image/png;base64,{}", b64),
                    provider: "openai".to_string(),
                    used_prompt: Some(prompt),
                });
            }
            if let Some(img_url) = json["data"][0]["url"].as_str() {
                let img_bytes = client
                    .get(img_url)
                    .send()
                    .await
                    .map_err(|e| format!("이미지 다운로드 실패: {}", e))?
                    .bytes()
                    .await
                    .map_err(|e| format!("이미지 수신 실패: {}", e))?;
                return Ok(AiImageResult {
                    data_url: to_data_url(&img_bytes),
                    provider: "openai".to_string(),
                    used_prompt: Some(prompt),
                });
            }
            Err("OpenAI 응답에서 이미지 데이터를 찾지 못했습니다.".to_string())
        }
        "gemini" | "gemini_paid" => {
            let is_paid = request.provider == "gemini_paid";
            let api_key = (if is_paid {
                request.gemini_paid_api_key.as_deref()
            } else {
                request.gemini_api_key.as_deref()
            })
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                if is_paid {
                    "Google Gemini 유료 API Key를 설정 창(AI 이미지 생성 탭)에서 입력해주세요.".to_string()
                } else {
                    "Google Gemini 무료 API Key를 설정 창(AI 이미지 생성 탭)에서 입력해주세요.".to_string()
                }
            })?;
            let raw_model = (if is_paid {
                request.gemini_paid_model.as_deref()
            } else {
                request.gemini_model.as_deref()
            })
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(if is_paid { "gemini-3.1-flash-image" } else { "gemini-2.5-flash-image" });
            // Migrate deprecated Imagen 3.0 IDs automatically
            let model = if raw_model.starts_with("imagen-3.0") {
                "gemini-2.5-flash-image"
            } else {
                raw_model
            };

            // 1) Try modern Gemini Interactions API
            let interactions_body = serde_json::json!({
                "model": model,
                "input": prompt,
                "response_format": {
                    "type": "image",
                    "mime_type": "image/png",
                    "aspect_ratio": aspect,
                }
            });
            let inter_resp = client
                .post("https://generativelanguage.googleapis.com/v1beta/interactions")
                .header("x-goog-api-key", api_key)
                .json(&interactions_body)
                .send()
                .await
                .map_err(|e| format!("Gemini API 요청 실패: {}", e))?;

            if inter_resp.status().is_success() {
                let json: serde_json::Value = inter_resp.json().await.map_err(|e| format!("응답 파싱 실패: {}", e))?;
                if let Some(b64) = json["output_image"]["data"].as_str() {
                    let mime = json["output_image"]["mime_type"].as_str().unwrap_or("image/png");
                    return Ok(AiImageResult {
                        data_url: format!("data:{};base64,{}", mime, b64),
                        provider: "gemini".to_string(),
                        used_prompt: Some(prompt),
                    });
                }
                if let Some(outputs) = json["outputs"].as_array() {
                    for item in outputs {
                        if item["type"].as_str() == Some("image") {
                            if let Some(b64) = item["data"].as_str() {
                                let mime = item["mime_type"].as_str().unwrap_or("image/png");
                                return Ok(AiImageResult {
                                    data_url: format!("data:{};base64,{}", mime, b64),
                                    provider: "gemini".to_string(),
                                    used_prompt: Some(prompt),
                                });
                            }
                        }
                    }
                }
            }

            // 2) Fallback: classic generateContent endpoint with IMAGE modality
            let gc_url = format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent",
                model
            );
            let gc_body = serde_json::json!({
                "contents": [{ "parts": [{ "text": prompt }] }],
                "generationConfig": {
                    "responseModalities": ["IMAGE", "TEXT"],
                    "imageConfig": { "aspectRatio": aspect }
                }
            });
            let gc_resp = client
                .post(&gc_url)
                .header("x-goog-api-key", api_key)
                .json(&gc_body)
                .send()
                .await
                .map_err(|e| format!("Gemini API 요청 실패: {}", e))?;

            if !gc_resp.status().is_success() {
                let status = gc_resp.status();
                let err_text = gc_resp.text().await.unwrap_or_default();
                return Err(format_provider_error(if is_paid { "Gemini 유료" } else { "Gemini" }, is_paid, status, &err_text));
            }
            let json: serde_json::Value = gc_resp.json().await.map_err(|e| format!("응답 파싱 실패: {}", e))?;
            if let Some(parts) = json["candidates"][0]["content"]["parts"].as_array() {
                for part in parts {
                    if let Some(inline) = part.get("inlineData") {
                        if let Some(b64) = inline["data"].as_str() {
                            let mime = inline["mimeType"].as_str().unwrap_or("image/png");
                            return Ok(AiImageResult {
                                data_url: format!("data:{};base64,{}", mime, b64),
                                provider: "gemini".to_string(),
                                used_prompt: Some(prompt),
                            });
                        }
                    }
                }
            }
            Err("Gemini 응답에서 이미지 데이터를 찾지 못했습니다.".to_string())
        }
        "stability" => {
            let api_key = request
                .stability_api_key
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "Stability AI API Key를 설정 창(AI 이미지 생성 탭)에서 입력해주세요.".to_string())?;
            let form = reqwest::multipart::Form::new()
                .text("prompt", prompt.clone())
                .text("aspect_ratio", aspect.to_string())
                .text("output_format", "png".to_string());
            let resp = client
                .post("https://api.stability.ai/v2beta/stable-image/generate/core")
                .bearer_auth(api_key)
                .header("Accept", "image/*")
                .multipart(form)
                .send()
                .await
                .map_err(|e| format!("Stability AI 요청 실패: {}", e))?;
            if !resp.status().is_success() {
                let status = resp.status();
                let err_text = resp.text().await.unwrap_or_default();
                return Err(format_provider_error("Stability AI", true, status, &err_text));
            }
            let bytes = resp.bytes().await.map_err(|e| format!("이미지 수신 실패: {}", e))?;
            Ok(AiImageResult {
                data_url: to_data_url(&bytes),
                provider: "stability".to_string(),
                used_prompt: Some(prompt),
            })
        }
        "muse_cli" => {
            let bin = resolve_muse_bin(request.muse_cli_path.as_deref());
            if !read_has_muse_cookies() {
                return Err("Muse AI 로그인 쿠키(hatch_sess)가 없습니다. 설정 창에서 [브라우저 로그인] 또는 hatch_sess 쿠키를 먼저 저장해주세요.".to_string());
            }

            let session_out = Command::new(&bin)
                .env("PATH", enhanced_path_env())
                .args(["session-start", "--title", "ArtMaru"])
                .output()
                .await
                .map_err(|e| format!("muse-cli 세션 생성 실행 실패 ({}): {}", bin, e))?;
            if !session_out.status.success() {
                let stderr = String::from_utf8_lossy(&session_out.stderr).trim().to_string();
                let stdout = String::from_utf8_lossy(&session_out.stdout).trim().to_string();
                let msg = if !stderr.is_empty() { stderr } else { stdout };
                return Err(format!("Muse CLI 세션 생성 실패: {}", msg.chars().take(280).collect::<String>()));
            }
            let session_stdout = String::from_utf8_lossy(&session_out.stdout);
            let session_json = parse_trailing_json(&session_stdout)
                .ok_or_else(|| "Muse CLI 새 채팅 ID 응답을 파싱할 수 없습니다.".to_string())?;
            let thread_id = session_json["session_id"]
                .as_str()
                .or_else(|| session_json["id"].as_str())
                .ok_or_else(|| "Muse CLI 새 채팅 ID를 받지 못했습니다.".to_string())?
                .to_string();

            let tmp_dir = std::env::temp_dir().join(format!("artmaru_muse_{}", uuid::Uuid::new_v4()));
            tokio::fs::create_dir_all(&tmp_dir)
                .await
                .map_err(|e| format!("임시 폴더 생성 실패: {}", e))?;
            let tmp_dir_str = tmp_dir.to_string_lossy().to_string();
            let formatted_prompt = format!("Create a high-quality {} image (no text, no watermarks): {}", aspect, prompt);

            let started_at = std::time::Instant::now();
            let output = Command::new(&bin)
                .env("PATH", enhanced_path_env())
                .args([
                    "send",
                    &formatted_prompt,
                    "--thread",
                    &thread_id,
                    "--wait",
                    "240",
                    "--download",
                    &tmp_dir_str,
                ])
                .output()
                .await
                .map_err(|e| {
                    let _ = std::fs::remove_dir_all(&tmp_dir);
                    format!("muse-cli 실행 실패 ({}): {}", bin, e)
                })?;

            if !output.status.success() {
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
                let _ = std::fs::remove_dir_all(&tmp_dir);
                let msg = if !stderr.is_empty() { stderr } else { stdout };
                return Err(format!("Muse CLI 오류: {}", msg.chars().take(320).collect::<String>()));
            }

            let pick_downloaded_file = |stdout: &str| -> Option<PathBuf> {
                if let Some(json) = parse_trailing_json(stdout) {
                    if let Some(arr) = json["downloads"].as_array() {
                        for d in arr.iter().rev() {
                            let p_str = d["saved_to"]
                                .as_str()
                                .or_else(|| d["file"].as_str())
                                .or_else(|| d["path"].as_str())
                                .unwrap_or("");
                            let p = PathBuf::from(p_str);
                            if p.is_file() {
                                return Some(p);
                            }
                        }
                    } else if let Some(p_str) = json["saved_to"]
                        .as_str()
                        .or_else(|| json["file"].as_str())
                    {
                        let p = PathBuf::from(p_str);
                        if p.is_file() {
                            return Some(p);
                        }
                    }
                }
                None
            };

            let stdout_str = String::from_utf8_lossy(&output.stdout);
            if let Some(json) = parse_trailing_json(&stdout_str) {
                if let Some(dl_err) = json["download_error"].as_str() {
                    let _ = std::fs::remove_dir_all(&tmp_dir);
                    return Err(format!("Muse CLI 다운로드 오류: {}", dl_err));
                }
            }
            let mut chosen = pick_downloaded_file(&stdout_str);
            if chosen.is_none() {
                let mut found = Vec::new();
                collect_media_files(&tmp_dir, &mut found);
                chosen = found.pop();
            }

            // Fallback: muse-cli `send --download` stops waiting after 15s of quiet time,
            // which can return before slow image generation (e.g. transparent PNG) finishes.
            // Poll the thread's files and download the generated image once it appears.
            if chosen.is_none() {
                let max_total = Duration::from_secs(240);
                let min_poll = Duration::from_secs(60);
                let poll_deadline = started_at + max_total;
                let fallback_deadline = std::time::Instant::now() + min_poll;
                let deadline = std::cmp::max(poll_deadline, fallback_deadline);

                while std::time::Instant::now() < deadline && chosen.is_none() {
                    if let Ok(files_out) = Command::new(&bin)
                        .env("PATH", enhanced_path_env())
                        .args(["files", "--thread", &thread_id, "--limit", "20"])
                        .output()
                        .await
                    {
                        if files_out.status.success() {
                            let files_stdout = String::from_utf8_lossy(&files_out.stdout);
                            if let Some(serde_json::Value::Array(items)) = parse_trailing_json(&files_stdout) {
                                let target_ref = items.iter().rev().find_map(|item| {
                                    let kind = item["kind"].as_str().unwrap_or("");
                                    let mime = item["mime"].as_str().unwrap_or("");
                                    let path = item["path"].as_str().unwrap_or("");
                                    let lower_path = path.to_lowercase();
                                    let is_image = kind == "image"
                                        || mime.starts_with("image/")
                                        || [".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"]
                                            .iter()
                                            .any(|ext| lower_path.ends_with(ext));
                                    if !is_image {
                                        return None;
                                    }
                                    if !path.is_empty() {
                                        Some(path.to_string())
                                    } else {
                                        item["variants"]["original"].as_str().map(|s| s.to_string())
                                    }
                                });

                                if let Some(file_ref) = target_ref {
                                    if let Ok(dl_out) = Command::new(&bin)
                                        .env("PATH", enhanced_path_env())
                                        .args(["download", &file_ref, "--thread", &thread_id, "-o", &tmp_dir_str, "-f"])
                                        .output()
                                        .await
                                    {
                                        if dl_out.status.success() {
                                            let dl_stdout = String::from_utf8_lossy(&dl_out.stdout);
                                            chosen = pick_downloaded_file(&dl_stdout);
                                            if chosen.is_none() {
                                                let mut found = Vec::new();
                                                collect_media_files(&tmp_dir, &mut found);
                                                chosen = found.pop();
                                            }
                                        }
                                    }
                                    if chosen.is_some() {
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    tokio::time::sleep(Duration::from_secs(3)).await;
                }
            }

            let result = if let Some(img_path) = chosen {
                match tokio::fs::read(&img_path).await {
                    Ok(bytes) if bytes.len() > 1024 => Ok(AiImageResult {
                        data_url: to_data_url(&bytes),
                        provider: "muse_cli".to_string(),
                        used_prompt: Some(prompt),
                    }),
                    Ok(_) => Err("Muse CLI에서 내려받은 파일 크기가 비정상적으로 작습니다.".to_string()),
                    Err(e) => Err(format!("생성된 이미지 읽기 실패: {}", e)),
                }
            } else {
                Err("Muse CLI 응답에서 이미지 파일을 찾지 못했습니다.".to_string())
            };
            let _ = std::fs::remove_dir_all(&tmp_dir);
            result
        }
        other => Err(format!("지원하지 않는 AI 이미지 도구입니다: {}", other)),
    }
}
