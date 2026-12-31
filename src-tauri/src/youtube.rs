use base64::{engine::general_purpose, Engine as _};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use crate::settings::app_data_dir;

const GOOGLE_AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const YOUTUBE_CHANNELS_URL: &str = "https://www.googleapis.com/youtube/v3/channels";
const YOUTUBE_BANNER_UPLOAD_URL: &str =
    "https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media";
const YOUTUBE_SCOPE: &str = "https://www.googleapis.com/auth/youtube";
const YOUTUBE_MAX_BYTES: usize = 6 * 1024 * 1024;

static OAUTH_SESSION_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeChannelInfo {
    pub channel_id: String,
    pub title: String,
    pub custom_url: Option<String>,
    pub thumbnail_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
struct YouTubeAuthStore {
    pub client_id: String,
    pub client_secret: String,
    pub access_token: String,
    pub refresh_token: String,
    pub expires_at_epoch: u64,
    pub channel: Option<YouTubeChannelInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeConnectionStatus {
    pub connected: bool,
    pub client_id: String,
    pub has_client_secret: bool,
    pub channel: Option<YouTubeChannelInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeUploadResult {
    pub channel_id: String,
    pub channel_title: String,
    pub banner_url: String,
    pub channel_url: String,
    pub studio_url: String,
}

fn auth_store_path() -> PathBuf {
    app_data_dir().join("youtube_auth.json")
}

fn now_epoch() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn load_auth_store() -> YouTubeAuthStore {
    let path = auth_store_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(store) = serde_json::from_str::<YouTubeAuthStore>(&content) {
            return store;
        }
    }
    YouTubeAuthStore::default()
}

fn save_auth_store(store: &YouTubeAuthStore) -> Result<(), String> {
    let path = auth_store_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(store).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

fn to_status(store: &YouTubeAuthStore) -> YouTubeConnectionStatus {
    let connected = !store.refresh_token.is_empty() && store.channel.is_some();
    YouTubeConnectionStatus {
        connected,
        client_id: store.client_id.clone(),
        has_client_secret: !store.client_secret.is_empty(),
        channel: if connected {
            store.channel.clone()
        } else {
            None
        },
    }
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 2);
    for &b in input.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

fn url_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
        } else if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
            out.push(bytes[i]);
            i += 1;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_query_params(target: &str) -> Vec<(String, String)> {
    let query = match target.split_once('?') {
        Some((_, q)) => q,
        None => return Vec::new(),
    };
    query
        .split('&')
        .filter_map(|pair| {
            if pair.is_empty() {
                return None;
            }
            let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
            Some((url_decode(k), url_decode(v)))
        })
        .collect()
}

fn open_browser_url(url: &str) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("브라우저를 열지 못했습니다: {}", e))?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map_err(|e| format!("브라우저를 열지 못했습니다: {}", e))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("브라우저를 열지 못했습니다: {}", e))?;
    }
    Ok(())
}

fn build_callback_html(success: bool, title: &str, message: &str) -> String {
    let accent = if success { "#22c55e" } else { "#ef4444" };
    let icon = if success { "✓" } else { "!" };
    format!(
        r#"<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ArtMaru — YouTube</title>
  <style>
    body {{
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
      background: #141417;
      color: #f2f2f5;
      padding: 24px;
    }}
    .card {{
      max-width: 440px;
      width: 100%;
      background: #1f1f25;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 16px;
      padding: 32px 28px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0,0,0,0.45);
    }}
    .badge {{
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: {accent};
      color: #fff;
      font-size: 28px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    }}
    h1 {{ font-size: 20px; margin: 0 0 10px; }}
    p {{ font-size: 14px; color: #a1a1ad; line-height: 1.6; margin: 0; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">{icon}</div>
    <h1>{title}</h1>
    <p>{message}</p>
  </div>
</body>
</html>"#
    )
}

fn wait_for_oauth_callback(
    listener: TcpListener,
    expected_state: String,
    session_id: u64,
) -> Result<String, String> {
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("로컬 인증 서버 설정 실패: {}", e))?;

    let deadline = Instant::now() + Duration::from_secs(180);

    loop {
        if OAUTH_SESSION_SEQ.load(Ordering::SeqCst) != session_id {
            return Err("구글 계정 연결이 취소되었습니다.".to_string());
        }
        if Instant::now() >= deadline {
            return Err("인증 시간이 초과되었습니다 (3분). 다시 시도해 주세요.".to_string());
        }

        match listener.accept() {
            Ok((mut stream, _)) => {
                let _ = stream.set_nonblocking(false);
                let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                let mut buf = [0u8; 8192];
                let n = stream.read(&mut buf).unwrap_or(0);
                if n == 0 {
                    continue;
                }
                let req = String::from_utf8_lossy(&buf[..n]);
                let first_line = req.lines().next().unwrap_or("");
                let target = first_line.split_whitespace().nth(1).unwrap_or("/");

                // Ignore favicon or unrelated browser requests
                if target.starts_with("/favicon") {
                    let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    continue;
                }

                let params = parse_query_params(target);
                let code = params
                    .iter()
                    .find(|(k, _)| k == "code")
                    .map(|(_, v)| v.clone());
                let state = params
                    .iter()
                    .find(|(k, _)| k == "state")
                    .map(|(_, v)| v.clone());
                let error = params
                    .iter()
                    .find(|(k, _)| k == "error")
                    .map(|(_, v)| v.clone());

                if let Some(err) = error {
                    let html = build_callback_html(
                        false,
                        "구글 계정 연결이 취소되었습니다",
                        "아트마루(ArtMaru) 앱으로 돌아가 다시 시도할 수 있습니다. 이 탭은 닫으셔도 됩니다.",
                    );
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        html.len(),
                        html
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    let _ = stream.flush();
                    return Err(format!("구글 인증이 거부되었거나 취소되었습니다 ({}).", err));
                }

                if state.as_deref() != Some(expected_state.as_str()) {
                    let html = build_callback_html(
                        false,
                        "보안 검증에 실패했습니다",
                        "잘못된 인증 요청입니다. 아트마루 앱에서 다시 연결해 주세요.",
                    );
                    let resp = format!(
                        "HTTP/1.1 400 Bad Request\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        html.len(),
                        html
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    let _ = stream.flush();
                    return Err("OAuth 보안 state 검증에 실패했습니다.".to_string());
                }

                if let Some(auth_code) = code {
                    let html = build_callback_html(
                        true,
                        "유튜브 채널 연결이 완료되었습니다!",
                        "이제 이 브라우저 탭을 닫고 아트마루(ArtMaru) 앱으로 돌아가 배너를 등록하세요.",
                    );
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        html.len(),
                        html
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    let _ = stream.flush();
                    return Ok(auth_code);
                }
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(120));
            }
            Err(e) => {
                return Err(format!("인증 응답 수신 중 오류 발생: {}", e));
            }
        }
    }
}

#[derive(Debug, Deserialize)]
struct GoogleTokenResponse {
    access_token: String,
    expires_in: Option<u64>,
    refresh_token: Option<String>,
}

fn extract_google_error(body: &str) -> String {
    if let Ok(v) = serde_json::from_str::<serde_json::Value>(body) {
        if let Some(msg) = v
            .get("error")
            .and_then(|e| e.get("message"))
            .and_then(|m| m.as_str())
        {
            return msg.to_string();
        }
        if let Some(desc) = v.get("error_description").and_then(|m| m.as_str()) {
            return desc.to_string();
        }
        if let Some(err) = v.get("error").and_then(|m| m.as_str()) {
            return err.to_string();
        }
    }
    body.chars().take(240).collect()
}

async fn fetch_my_channel(
    client: &reqwest::Client,
    access_token: &str,
) -> Result<YouTubeChannelInfo, String> {
    let resp = client
        .get(YOUTUBE_CHANNELS_URL)
        .query(&[("part", "snippet"), ("mine", "true")])
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| format!("유튜브 채널 조회 실패: {}", e))?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "유튜브 채널 정보를 가져오지 못했습니다 ({}): {}",
            status.as_u16(),
            extract_google_error(&text)
        ));
    }

    let json: serde_json::Value =
        serde_json::from_str(&text).map_err(|e| format!("채널 응답 파싱 오류: {}", e))?;
    let item = json
        .get("items")
        .and_then(|i| i.as_array())
        .and_then(|arr| arr.first())
        .ok_or_else(|| {
            "이 구글 계정에 연결된 유튜브 채널을 찾을 수 없습니다. 유튜브에서 채널을 먼저 개설해 주세요."
                .to_string()
        })?;

    let channel_id = item
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    let snippet = item.get("snippet");
    let title = snippet
        .and_then(|s| s.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("My YouTube Channel")
        .to_string();
    let custom_url = snippet
        .and_then(|s| s.get("customUrl"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let thumbnail_url = snippet
        .and_then(|s| s.get("thumbnails"))
        .and_then(|t| t.get("medium").or_else(|| t.get("default")))
        .and_then(|m| m.get("url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    if channel_id.is_empty() {
        return Err("유튜브 채널 ID를 확인할 수 없습니다.".to_string());
    }

    Ok(YouTubeChannelInfo {
        channel_id,
        title,
        custom_url,
        thumbnail_url,
    })
}

async fn ensure_valid_access_token(
    client: &reqwest::Client,
    store: &mut YouTubeAuthStore,
) -> Result<String, String> {
    if !store.access_token.is_empty() && store.expires_at_epoch > now_epoch() + 60 {
        return Ok(store.access_token.clone());
    }
    if store.refresh_token.is_empty() {
        return Err("유튜브 계정이 연결되어 있지 않습니다. 먼저 구글 계정을 연결해 주세요.".to_string());
    }
    if store.client_id.is_empty() || store.client_secret.is_empty() {
        return Err("Google OAuth Client ID 및 Client Secret이 설정되지 않았습니다.".to_string());
    }

    let resp = client
        .post(GOOGLE_TOKEN_URL)
        .form(&[
            ("client_id", store.client_id.as_str()),
            ("client_secret", store.client_secret.as_str()),
            ("refresh_token", store.refresh_token.as_str()),
            ("grant_type", "refresh_token"),
        ])
        .send()
        .await
        .map_err(|e| format!("구글 인증 토큰 갱신 실패: {}", e))?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "인증 토큰이 만료되었습니다. 계정을 다시 연결해 주세요 ({}).",
            extract_google_error(&text)
        ));
    }

    let token: GoogleTokenResponse =
        serde_json::from_str(&text).map_err(|e| format!("토큰 응답 파싱 오류: {}", e))?;
    store.access_token = token.access_token;
    store.expires_at_epoch = now_epoch() + token.expires_in.unwrap_or(3600);
    if let Some(rt) = token.refresh_token {
        if !rt.is_empty() {
            store.refresh_token = rt;
        }
    }
    save_auth_store(store)?;
    Ok(store.access_token.clone())
}

fn decode_banner_data_url(data_url: &str) -> Result<(Vec<u8>, &'static str), String> {
    let (header, b64) = data_url
        .split_once(',')
        .ok_or_else(|| "올바르지 않은 이미지 데이터 형식입니다.".to_string())?;
    let mime = if header.contains("image/png") {
        "image/png"
    } else if header.contains("image/jpeg") || header.contains("image/jpg") {
        "image/jpeg"
    } else {
        "image/jpeg"
    };
    let bytes = general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| format!("이미지 디코딩 실패: {}", e))?;
    if bytes.is_empty() {
        return Err("이미지 데이터가 비어 있습니다.".to_string());
    }
    if bytes.len() > YOUTUBE_MAX_BYTES {
        return Err(format!(
            "이미지 크기({:.2} MB)가 유튜브 최대 제한(6.00 MB)을 초과합니다. JPG 품질을 낮춰 주세요.",
            bytes.len() as f64 / (1024.0 * 1024.0)
        ));
    }
    Ok((bytes, mime))
}

#[tauri::command]
pub async fn youtube_get_status() -> Result<YouTubeConnectionStatus, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let store = load_auth_store();
        to_status(&store)
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn youtube_save_oauth_config(
    client_id: String,
    client_secret: String,
) -> Result<YouTubeConnectionStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut store = load_auth_store();
        let next_id = client_id.trim().to_string();
        let next_secret = client_secret.trim().to_string();

        if next_id != store.client_id {
            store.client_id = next_id;
            // If Client ID changed, reset tokens so user re-authenticates cleanly
            store.access_token.clear();
            store.refresh_token.clear();
            store.expires_at_epoch = 0;
            store.channel = None;
        }
        if !next_secret.is_empty() {
            store.client_secret = next_secret;
        }
        save_auth_store(&store)?;
        Ok(to_status(&store))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn youtube_cancel_connect() -> Result<(), String> {
    OAUTH_SESSION_SEQ.fetch_add(1, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub async fn youtube_disconnect_account(
    clear_credentials: Option<bool>,
) -> Result<YouTubeConnectionStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut store = load_auth_store();
        store.access_token.clear();
        store.refresh_token.clear();
        store.expires_at_epoch = 0;
        store.channel = None;
        if clear_credentials.unwrap_or(false) {
            store.client_id.clear();
            store.client_secret.clear();
        }
        save_auth_store(&store)?;
        Ok(to_status(&store))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn youtube_connect_account(
    client_id: Option<String>,
    client_secret: Option<String>,
) -> Result<YouTubeConnectionStatus, String> {
    let mut store = load_auth_store();

    let mut client_id_changed = false;
    if let Some(cid) = client_id {
        let trimmed = cid.trim().to_string();
        if !trimmed.is_empty() {
            if !store.client_id.is_empty() && store.client_id != trimmed {
                client_id_changed = true;
            }
            store.client_id = trimmed;
        }
    }
    let secret_provided = client_secret
        .as_deref()
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);
    if client_id_changed && !secret_provided {
        return Err(
            "클라이언트 ID가 변경되었습니다. 새 OAuth 클라이언트의 보안 비밀번호(Client Secret)도 함께 입력해 주세요."
                .to_string(),
        );
    }
    if let Some(csec) = client_secret {
        let trimmed = csec.trim().to_string();
        if !trimmed.is_empty() {
            store.client_secret = trimmed;
        }
    }

    if store.client_id.is_empty() || store.client_secret.is_empty() {
        return Err(
            "Google Cloud OAuth 클라이언트 ID와 클라이언트 보안 비밀번호(Secret)를 입력해 주세요."
                .to_string(),
        );
    }

    save_auth_store(&store)?;

    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("로컬 인증 포트를 열 수 없습니다: {}", e))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("로컬 포트 확인 실패: {}", e))?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{}", port);
    let state = uuid::Uuid::new_v4().to_string();

    let auth_url = format!(
        "{}?client_id={}&redirect_uri={}&response_type=code&scope={}&access_type=offline&prompt=consent&state={}",
        GOOGLE_AUTH_URL,
        url_encode(&store.client_id),
        url_encode(&redirect_uri),
        url_encode(YOUTUBE_SCOPE),
        url_encode(&state),
    );

    let session_id = OAUTH_SESSION_SEQ.fetch_add(1, Ordering::SeqCst) + 1;

    open_browser_url(&auth_url)?;

    let code = tauri::async_runtime::spawn_blocking(move || {
        wait_for_oauth_callback(listener, state, session_id)
    })
    .await
    .map_err(|e| e.to_string())??;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;

    let token_resp = client
        .post(GOOGLE_TOKEN_URL)
        .form(&[
            ("code", code.as_str()),
            ("client_id", store.client_id.as_str()),
            ("client_secret", store.client_secret.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await
        .map_err(|e| format!("구글 인증 토큰 교환 실패: {}", e))?;

    let status = token_resp.status();
    let body = token_resp.text().await.unwrap_or_default();
    if !status.is_success() {
        let g_err = extract_google_error(&body);
        if g_err.contains("deleted_client") || g_err.contains("invalid_client") {
            return Err(format!(
                "Google Cloud에서 해당 OAuth 클라이언트가 삭제되었거나 유효하지 않습니다 ({}). Google Cloud 콘솔에서 새 '데스크톱 앱' OAuth 클라이언트 ID와 보안 비밀번호를 발급받아 다시 입력해 주세요.",
                g_err
            ));
        }
        return Err(format!(
            "구글 인증 토큰 발급 실패 ({}): {}",
            status.as_u16(),
            g_err
        ));
    }

    let token_data: GoogleTokenResponse =
        serde_json::from_str(&body).map_err(|e| format!("토큰 응답 파싱 오류: {}", e))?;

    let channel = fetch_my_channel(&client, &token_data.access_token).await?;

    store.access_token = token_data.access_token;
    store.expires_at_epoch = now_epoch() + token_data.expires_in.unwrap_or(3600);
    if let Some(rt) = token_data.refresh_token {
        if !rt.is_empty() {
            store.refresh_token = rt;
        }
    }
    store.channel = Some(channel);
    save_auth_store(&store)?;

    Ok(to_status(&store))
}

#[tauri::command]
pub async fn youtube_upload_banner(data_url: String) -> Result<YouTubeUploadResult, String> {
    let (bytes, mime) = decode_banner_data_url(&data_url)?;
    let mut store = load_auth_store();

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;

    let access_token = ensure_valid_access_token(&client, &mut store).await?;

    // 1. Upload banner image to channelBanners.insert
    let upload_resp = client
        .post(YOUTUBE_BANNER_UPLOAD_URL)
        .bearer_auth(&access_token)
        .header(reqwest::header::CONTENT_TYPE, mime)
        .body(bytes)
        .send()
        .await
        .map_err(|e| format!("배너 이미지 업로드 요청 실패: {}", e))?;

    let upload_status = upload_resp.status();
    let upload_text = upload_resp.text().await.unwrap_or_default();
    if !upload_status.is_success() {
        return Err(format!(
            "배너 업로드 실패 ({}): {}",
            upload_status.as_u16(),
            extract_google_error(&upload_text)
        ));
    }

    let upload_json: serde_json::Value =
        serde_json::from_str(&upload_text).map_err(|e| format!("업로드 응답 파싱 실패: {}", e))?;
    let banner_url = upload_json
        .get("url")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "업로드된 배너 URL을 응답에서 찾지 못했습니다.".to_string())?
        .to_string();

    // 2. Fetch existing channel brandingSettings to preserve channel metadata
    let channel_resp = client
        .get(YOUTUBE_CHANNELS_URL)
        .query(&[("part", "brandingSettings,snippet"), ("mine", "true")])
        .bearer_auth(&access_token)
        .send()
        .await
        .map_err(|e| format!("채널 브랜딩 설정 조회 실패: {}", e))?;

    let ch_status = channel_resp.status();
    let ch_text = channel_resp.text().await.unwrap_or_default();
    if !ch_status.is_success() {
        return Err(format!(
            "채널 설정 조회 실패 ({}): {}",
            ch_status.as_u16(),
            extract_google_error(&ch_text)
        ));
    }

    let ch_json: serde_json::Value =
        serde_json::from_str(&ch_text).map_err(|e| format!("채널 설정 파싱 실패: {}", e))?;
    let item = ch_json
        .get("items")
        .and_then(|v| v.as_array())
        .and_then(|a| a.first())
        .ok_or_else(|| "연결된 유튜브 채널을 찾지 못했습니다.".to_string())?;

    let channel_id = item
        .get("id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "채널 ID를 찾지 못했습니다.".to_string())?
        .to_string();
    let channel_title = item
        .get("snippet")
        .and_then(|s| s.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("My YouTube Channel")
        .to_string();

    let mut branding_settings = item
        .get("brandingSettings")
        .cloned()
        .unwrap_or_else(|| serde_json::json!({}));
    if !branding_settings.is_object() {
        branding_settings = serde_json::json!({});
    }
    if let Some(obj) = branding_settings.as_object_mut() {
        let mut image_obj = obj
            .get("image")
            .and_then(|v| v.as_object())
            .cloned()
            .unwrap_or_default();
        image_obj.insert(
            "bannerExternalUrl".to_string(),
            serde_json::Value::String(banner_url.clone()),
        );
        obj.insert("image".to_string(), serde_json::Value::Object(image_obj));
    }

    // 3. Apply banner to channel via channels.update
    let update_body = serde_json::json!({
        "id": channel_id,
        "brandingSettings": branding_settings,
    });

    let update_resp = client
        .put(YOUTUBE_CHANNELS_URL)
        .query(&[("part", "brandingSettings")])
        .bearer_auth(&access_token)
        .json(&update_body)
        .send()
        .await
        .map_err(|e| format!("채널 배너 적용 요청 실패: {}", e))?;

    let upd_status = update_resp.status();
    let upd_text = update_resp.text().await.unwrap_or_default();
    if !upd_status.is_success() {
        return Err(format!(
            "채널 배너 적용 실패 ({}): {}",
            upd_status.as_u16(),
            extract_google_error(&upd_text)
        ));
    }

    // Update cached channel info if needed
    if let Some(ref mut ch) = store.channel {
        ch.channel_id = channel_id.clone();
        ch.title = channel_title.clone();
        let _ = save_auth_store(&store);
    }

    Ok(YouTubeUploadResult {
        channel_url: format!("https://www.youtube.com/channel/{}", channel_id),
        studio_url: format!(
            "https://studio.youtube.com/channel/{}/editing/images",
            channel_id
        ),
        channel_id,
        channel_title,
        banner_url,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YouTubePreviewVideo {
    pub id: String,
    pub title: String,
    pub thumbnail_url: String,
    pub published_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YouTubeChannelPreviewData {
    pub channel_id: String,
    pub title: String,
    pub custom_url: Option<String>,
    pub description: Option<String>,
    pub thumbnail_url: Option<String>,
    pub banner_url: Option<String>,
    pub subscriber_count: Option<String>,
    pub video_count: Option<String>,
    pub videos: Vec<YouTubePreviewVideo>,
}

#[tauri::command]
pub async fn youtube_get_channel_preview_data() -> Result<Option<YouTubeChannelPreviewData>, String> {
    let mut store = load_auth_store();
    if store.refresh_token.is_empty() && store.access_token.is_empty() {
        return Ok(None);
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    let access_token = match ensure_valid_access_token(&client, &mut store).await {
        Ok(tok) => tok,
        Err(_) => return Ok(None),
    };

    let ch_resp = client
        .get(YOUTUBE_CHANNELS_URL)
        .query(&[
            ("part", "snippet,brandingSettings,statistics,contentDetails"),
            ("mine", "true"),
        ])
        .bearer_auth(&access_token)
        .send()
        .await
        .map_err(|e| format!("채널 정보 조회 실패: {}", e))?;

    if !ch_resp.status().is_success() {
        return Ok(None);
    }
    let ch_text = ch_resp.text().await.unwrap_or_default();
    let ch_json: serde_json::Value = match serde_json::from_str(&ch_text) {
        Ok(v) => v,
        Err(_) => return Ok(None),
    };
    let item = match ch_json
        .get("items")
        .and_then(|i| i.as_array())
        .and_then(|a| a.first())
    {
        Some(v) => v,
        None => return Ok(None),
    };

    let channel_id = item
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    if channel_id.is_empty() {
        return Ok(None);
    }

    let snippet = item.get("snippet");
    let title = snippet
        .and_then(|s| s.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("My YouTube Channel")
        .to_string();
    let custom_url = snippet
        .and_then(|s| s.get("customUrl"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let description = snippet
        .and_then(|s| s.get("description"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let thumbnail_url = snippet
        .and_then(|s| s.get("thumbnails"))
        .and_then(|t| t.get("medium").or_else(|| t.get("default")))
        .and_then(|m| m.get("url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let banner_url = item
        .get("brandingSettings")
        .and_then(|b| b.get("image"))
        .and_then(|img| img.get("bannerExternalUrl"))
        .and_then(|v| v.as_str())
        .map(|s| {
            // Request full uncropped 16:9 banner from Google CDN (works for TV, PC, tablet, mobile crops)
            if s.contains('=') {
                s.to_string()
            } else {
                format!("{}=w2560-no-nd-rj", s)
            }
        });

    let stats = item.get("statistics");
    let subscriber_count = stats
        .and_then(|s| s.get("subscriberCount"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());
    let video_count = stats
        .and_then(|s| s.get("videoCount"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let uploads_playlist_id = item
        .get("contentDetails")
        .and_then(|c| c.get("relatedPlaylists"))
        .and_then(|r| r.get("uploads"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut videos = Vec::new();
    if let Some(pid) = uploads_playlist_id {
        if let Ok(pl_resp) = client
            .get("https://www.googleapis.com/youtube/v3/playlistItems")
            .query(&[
                ("part", "snippet"),
                ("playlistId", pid.as_str()),
                ("maxResults", "4"),
            ])
            .bearer_auth(&access_token)
            .send()
            .await
        {
            if pl_resp.status().is_success() {
                if let Ok(pl_text) = pl_resp.text().await {
                    if let Ok(pl_json) = serde_json::from_str::<serde_json::Value>(&pl_text) {
                        if let Some(items) = pl_json.get("items").and_then(|i| i.as_array()) {
                            for v in items {
                                let sn = match v.get("snippet") {
                                    Some(s) => s,
                                    None => continue,
                                };
                                let vid_id = sn
                                    .get("resourceId")
                                    .and_then(|r| r.get("videoId"))
                                    .and_then(|x| x.as_str())
                                    .unwrap_or_default()
                                    .to_string();
                                let vtitle = sn
                                    .get("title")
                                    .and_then(|x| x.as_str())
                                    .unwrap_or_default()
                                    .to_string();
                                let vthumb = sn
                                    .get("thumbnails")
                                    .and_then(|t| {
                                        t.get("medium")
                                            .or_else(|| t.get("high"))
                                            .or_else(|| t.get("default"))
                                    })
                                    .and_then(|m| m.get("url"))
                                    .and_then(|x| x.as_str())
                                    .unwrap_or_default()
                                    .to_string();
                                let pub_at = sn
                                    .get("publishedAt")
                                    .and_then(|x| x.as_str())
                                    .unwrap_or_default()
                                    .to_string();
                                if !vid_id.is_empty() && !vthumb.is_empty() {
                                    videos.push(YouTubePreviewVideo {
                                        id: vid_id,
                                        title: vtitle,
                                        thumbnail_url: vthumb,
                                        published_at: pub_at,
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    Ok(Some(YouTubeChannelPreviewData {
        channel_id,
        title,
        custom_url,
        description,
        thumbnail_url,
        banner_url,
        subscriber_count,
        video_count,
        videos,
    }))
}
