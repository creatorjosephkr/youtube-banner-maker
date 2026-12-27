use crate::settings::app_data_dir;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomClipartItem {
    pub id: String,
    pub name: String,
    pub format: String, // "svg" | "png"
    pub file_name: String,
    pub category: String,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct StoredClipartMeta {
    id: String,
    name: String,
    format: String,
    file_name: String,
    category: String,
}

fn clipart_dir() -> PathBuf {
    let dir = app_data_dir().join("CustomClipart");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn index_path() -> PathBuf {
    clipart_dir().join("index.json")
}

fn load_meta() -> Vec<StoredClipartMeta> {
    fs::read_to_string(index_path())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_meta(items: &[StoredClipartMeta]) -> Result<(), String> {
    let json = serde_json::to_string_pretty(items).map_err(|e| e.to_string())?;
    fs::write(index_path(), json).map_err(|e| e.to_string())
}

fn file_to_data_url(path: &PathBuf, format: &str) -> Option<String> {
    let bytes = fs::read(path).ok()?;
    let mime = if format == "svg" {
        "image/svg+xml"
    } else {
        "image/png"
    };
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Some(format!("data:{};base64,{}", mime, b64))
}

#[tauri::command]
pub fn list_custom_clipart() -> Result<Vec<CustomClipartItem>, String> {
    let dir = clipart_dir();
    let metas = load_meta();
    let mut out = Vec::new();
    for m in metas {
        let p = dir.join(&m.file_name);
        if let Some(data_url) = file_to_data_url(&p, &m.format) {
            out.push(CustomClipartItem {
                id: m.id,
                name: m.name,
                format: m.format,
                file_name: m.file_name,
                category: m.category,
                data_url,
            });
        }
    }
    Ok(out)
}

#[tauri::command]
pub fn add_custom_clipart(
    name: String,
    format: String,
    data_url: String,
    category: Option<String>,
) -> Result<CustomClipartItem, String> {
    let (_, b64) = data_url
        .split_once(',')
        .ok_or_else(|| "유효하지 않은 파일 데이터입니다.".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("파일 크기가 20MB를 초과합니다.".to_string());
    }

    let id = Uuid::new_v4().to_string();
    let ext = if format.to_lowercase() == "svg" {
        "svg"
    } else {
        "png"
    };
    let file_name = format!("{}.{}", id, ext);
    let path = clipart_dir().join(&file_name);
    fs::write(&path, &bytes).map_err(|e| e.to_string())?;

    let cat = category.unwrap_or_else(|| "내 클립아트".to_string());
    let mut metas = load_meta();
    metas.push(StoredClipartMeta {
        id: id.clone(),
        name: name.clone(),
        format: ext.to_string(),
        file_name: file_name.clone(),
        category: cat.clone(),
    });
    save_meta(&metas)?;

    Ok(CustomClipartItem {
        id,
        name,
        format: ext.to_string(),
        file_name,
        category: cat,
        data_url,
    })
}

#[tauri::command]
pub fn delete_custom_clipart(id: String) -> Result<(), String> {
    let dir = clipart_dir();
    let mut metas = load_meta();
    if let Some(pos) = metas.iter().position(|m| m.id == id) {
        let removed = metas.remove(pos);
        let _ = fs::remove_file(dir.join(removed.file_name));
        save_meta(&metas)?;
    }
    Ok(())
}
