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
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings {
    pub theme: String, // "light" | "dark"
    pub language: Option<String>, // "ko" | "en"
    pub default_project_folder: String,
    pub auto_save_enabled: bool,
    pub auto_save_interval_sec: u32,
    pub favorite_colors: Vec<String>,
    pub recent_projects: Vec<RecentProjectEntry>,
    pub text_presets: Vec<serde_json::Value>,
    pub default_export_format: String, // "jpg" | "png"
    pub default_jpg_quality: u8,
    pub rembg_api_key: String,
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
    settings.recent_projects.truncate(20);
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
