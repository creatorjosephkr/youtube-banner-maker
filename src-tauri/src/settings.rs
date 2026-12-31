use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub fn app_data_dir() -> PathBuf {
    let base = dirs::data_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("ArtMaru");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn settings_path() -> PathBuf {
    app_data_dir().join("settings.json")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentProjectEntry {
    pub path: String,
    pub name: String,
    pub updated_at: String,
    pub thumbnail_data_url: Option<String>,
    #[serde(default)]
    pub document_kind: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub theme: String, // "light" | "dark"
    pub language: Option<String>, // "ko" | "en"
    pub default_project_folder: String,
    pub default_canvas_color: String,
    pub auto_save_enabled: bool,
    pub auto_save_interval_sec: u32,
    pub favorite_colors: Vec<String>,
    pub recent_projects: Vec<RecentProjectEntry>,
    pub text_presets: Vec<serde_json::Value>,
    pub default_export_format: String, // "jpg" | "png"
    pub default_jpg_quality: u8,
    pub rembg_api_key: String,
    #[serde(default)]
    pub ai_image: Option<serde_json::Value>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let default_dir = dirs::document_dir()
            .map(|p| p.join("ArtMaru"))
            .unwrap_or_else(|| app_data_dir().join("Projects"));
        Self {
            theme: "dark".to_string(),
            language: None,
            default_project_folder: default_dir.to_string_lossy().to_string(),
            default_canvas_color: "#FFFFFF".to_string(),
            auto_save_enabled: true,
            auto_save_interval_sec: 60,
            favorite_colors: vec![
                "#FF0000".to_string(),
                "#FFFFFF".to_string(),
                "#000000".to_string(),
                "#FFD400".to_string(),
                "#00C8FF".to_string(),
                "#22C55E".to_string(),
                "#A855F7".to_string(),
                "#FF6B35".to_string(),
            ],
            recent_projects: Vec::new(),
            text_presets: Vec::new(),
            default_export_format: "jpg".to_string(),
            default_jpg_quality: 92,
            rembg_api_key: String::new(),
            ai_image: None,
        }
    }
}

pub fn load_settings_internal() -> AppSettings {
    let path = settings_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(s) = serde_json::from_str::<AppSettings>(&content) {
            return s;
        }
    }
    AppSettings::default()
}

pub fn save_settings_internal(settings: &AppSettings) -> Result<(), String> {
    let path = settings_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

fn prune_missing_recent_projects(settings: &mut AppSettings) -> bool {
    let before = settings.recent_projects.len();
    settings
        .recent_projects
        .retain(|item| Path::new(&item.path).is_file());
    settings.recent_projects.len() != before
}

#[tauri::command]
pub async fn load_settings() -> Result<AppSettings, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut settings = load_settings_internal();
        if prune_missing_recent_projects(&mut settings) {
            let _ = save_settings_internal(&settings);
        }
        settings
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_settings(settings: AppSettings) -> Result<(), String> {
    save_settings_internal(&settings)
}

#[tauri::command]
pub fn add_recent_project(entry: RecentProjectEntry) -> Result<Vec<RecentProjectEntry>, String> {
    let mut settings = load_settings_internal();
    prune_missing_recent_projects(&mut settings);
    settings.recent_projects.retain(|item| item.path != entry.path);
    settings.recent_projects.insert(0, entry);
    settings.recent_projects.truncate(500);
    save_settings_internal(&settings)?;
    Ok(settings.recent_projects)
}

#[tauri::command]
pub async fn refresh_recent_projects() -> Result<Vec<RecentProjectEntry>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let mut settings = load_settings_internal();
        if prune_missing_recent_projects(&mut settings) {
            let _ = save_settings_internal(&settings);
        }
        Ok(settings.recent_projects)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn sanitize_project_name(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let without_ext = if trimmed.len() >= 8 && trimmed[trimmed.len() - 8..].eq_ignore_ascii_case(".artmaru") {
        trimmed[..trimmed.len() - 8].trim()
    } else {
        trimmed
    };
    if without_ext.is_empty() {
        return Err("프로젝트 이름을 입력하세요.".to_string());
    }
    if without_ext == "." || without_ext == ".." {
        return Err("사용할 수 없는 프로젝트 이름입니다.".to_string());
    }
    let invalid = ['/', '\\', ':', '*', '?', '"', '<', '>', '|', '\0'];
    if without_ext.chars().any(|c| invalid.contains(&c)) {
        return Err("파일 이름에 사용할 수 없는 문자가 포함되어 있습니다.".to_string());
    }
    Ok(without_ext.to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenameProjectResult {
    pub entry: RecentProjectEntry,
    pub recent_projects: Vec<RecentProjectEntry>,
}

#[tauri::command]
pub async fn delete_recent_projects(paths: Vec<String>) -> Result<Vec<RecentProjectEntry>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut deleted_paths: Vec<String> = Vec::new();
        for p in &paths {
            let file_path = Path::new(p);
            if file_path.is_file() {
                fs::remove_file(file_path).map_err(|e| format!("파일 삭제 실패 ({}): {}", p, e))?;
            }
            deleted_paths.push(p.clone());
        }
        let mut settings = load_settings_internal();
        settings
            .recent_projects
            .retain(|item| !deleted_paths.contains(&item.path));
        prune_missing_recent_projects(&mut settings);
        save_settings_internal(&settings)?;
        Ok(settings.recent_projects)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn rename_recent_project(path: String, new_name: String) -> Result<RenameProjectResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let clean_name = sanitize_project_name(&new_name)?;
        let src = Path::new(&path);
        if !src.is_file() {
            return Err("프로젝트 파일을 찾을 수 없습니다.".to_string());
        }
        let parent = src
            .parent()
            .ok_or_else(|| "프로젝트 폴더 경로를 확인할 수 없습니다.".to_string())?;
        let dst = parent.join(format!("{}.artmaru", clean_name));
        let dst_str = dst.to_string_lossy().to_string();

        if dst != src {
            if dst.exists() {
                return Err("같은 이름의 프로젝트 파일이 이미 존재합니다.".to_string());
            }
            fs::rename(src, &dst).map_err(|e| format!("이름 바꾸기 실패: {}", e))?;
        }

        let mut settings = load_settings_internal();
        let mut updated_entry: Option<RecentProjectEntry> = None;
        for item in &mut settings.recent_projects {
            if item.path == path {
                item.path = dst_str.clone();
                item.name = clean_name.clone();
                updated_entry = Some(item.clone());
                break;
            }
        }
        let entry = updated_entry.unwrap_or(RecentProjectEntry {
            path: dst_str.clone(),
            name: clean_name.clone(),
            updated_at: String::new(),
            thumbnail_data_url: None,
            document_kind: None,
        });
        prune_missing_recent_projects(&mut settings);
        save_settings_internal(&settings)?;
        Ok(RenameProjectResult {
            entry,
            recent_projects: settings.recent_projects,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_platform_info() -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let os = std::env::consts::OS;
        let arch = std::env::consts::ARCH;
        let is_macos_sonoma_or_later = if cfg!(target_os = "macos") {
            let output = std::process::Command::new("sw_vers")
                .arg("-productVersion")
                .output()
                .ok();
            output
                .and_then(|o| String::from_utf8(o.stdout).ok())
                .and_then(|v| v.trim().split('.').next()?.parse::<u32>().ok())
                .map(|major| major >= 14)
                .unwrap_or(false)
        } else {
            false
        };
        let preferred_language = if cfg!(target_os = "macos") {
            std::process::Command::new("defaults")
                .args(["read", "-g", "AppleLanguages"])
                .output()
                .ok()
                .and_then(|o| String::from_utf8(o.stdout).ok())
                .and_then(|s| {
                    s.lines()
                        .find_map(|line| {
                            let t = line.trim().trim_end_matches(',').trim_matches('"');
                            if !t.is_empty() && t != "(" && t != ")" {
                                Some(t.to_string())
                            } else {
                                None
                            }
                        })
                })
                .unwrap_or_else(|| "ko-KR".to_string())
        } else {
            std::env::var("LANG").unwrap_or_default()
        };
        serde_json::json!({
            "os": os,
            "arch": arch,
            "isMacosSonomaOrLater": is_macos_sonoma_or_later,
            "preferredLanguage": preferred_language,
            "appDataDir": app_data_dir().to_string_lossy()
        })
    })
    .await
    .map_err(|e| e.to_string())
}
