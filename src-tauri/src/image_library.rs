use crate::settings::app_data_dir;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryImageItem {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub mime: String,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct StoredLibraryMeta {
    id: String,
    name: String,
    file_name: String,
    mime: String,
}

fn library_dir() -> PathBuf {
    let dir = app_data_dir().join("ImageLibrary");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn index_path() -> PathBuf {
    library_dir().join("index.json")
}

fn load_meta() -> Vec<StoredLibraryMeta> {
    fs::read_to_string(index_path())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_meta(items: &[StoredLibraryMeta]) -> Result<(), String> {
    let json = serde_json::to_string_pretty(items).map_err(|e| e.to_string())?;
    fs::write(index_path(), json).map_err(|e| e.to_string())
}

fn parse_data_url_mime(header: &str) -> (&'static str, &'static str) {
    let lower = header.to_lowercase();
    if lower.contains("image/jpeg") || lower.contains("image/jpg") {
        ("image/jpeg", "jpg")
    } else if lower.contains("image/webp") {
        ("image/webp", "webp")
    } else if lower.contains("image/gif") {
        ("image/gif", "gif")
    } else {
        ("image/png", "png")
    }
}

#[tauri::command]
pub fn list_library_images() -> Result<Vec<LibraryImageItem>, String> {
    let dir = library_dir();
    let metas = load_meta();
    let mut out = Vec::new();
    for m in metas {
        let p = dir.join(&m.file_name);
        if let Ok(bytes) = fs::read(&p) {
            let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
            out.push(LibraryImageItem {
                id: m.id,
                name: m.name,
                file_name: m.file_name,
                mime: m.mime.clone(),
                data_url: format!("data:{};base64,{}", m.mime, b64),
            });
        }
    }
    Ok(out)
}

#[tauri::command]
pub fn add_library_image(name: String, data_url: String) -> Result<LibraryImageItem, String> {
    let (header, b64) = data_url
        .split_once(',')
        .ok_or_else(|| "유효하지 않은 이미지 데이터입니다.".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 30 * 1024 * 1024 {
        return Err("이미지 크기가 30MB를 초과합니다.".to_string());
    }

    let (mime, ext) = parse_data_url_mime(header);
    let id = Uuid::new_v4().to_string();
    let file_name = format!("{}.{}", id, ext);
    let path = library_dir().join(&file_name);
    fs::write(&path, &bytes).map_err(|e| e.to_string())?;

    let clean_name = if name.trim().is_empty() {
        "이미지".to_string()
    } else {
        name.trim().to_string()
    };

    let mut metas = load_meta();
    metas.insert(
        0,
        StoredLibraryMeta {
            id: id.clone(),
            name: clean_name.clone(),
            file_name: file_name.clone(),
            mime: mime.to_string(),
        },
    );
    save_meta(&metas)?;

    Ok(LibraryImageItem {
        id,
        name: clean_name,
        file_name,
        mime: mime.to_string(),
        data_url,
    })
}

#[tauri::command]
pub fn delete_library_image(id: String) -> Result<(), String> {
    let mut metas = load_meta();
    if let Some(pos) = metas.iter().position(|m| m.id == id) {
        let removed = metas.remove(pos);
        let _ = fs::remove_file(library_dir().join(removed.file_name));
        save_meta(&metas)?;
    }
    Ok(())
}
