use crate::settings::app_data_dir;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Cursor, Read, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

// Non-ASCII magic header prefixed before the ZIP payload so macOS QuickLook never
// sniffs `.artmaru` as text and displays ProjectIcon.icns consistently.
const ARTMARU_MAGIC: &[u8; 8] = &[0x89, 0xA4, 0xB7, 0x4D, 0x00, 0x01, 0x0D, 0x0A];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSavePayload {
    pub path: String,
    pub manifest_json: String,
    pub thumbnail_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectLoadResult {
    pub path: String,
    pub manifest_json: String,
    pub thumbnail_data_url: Option<String>,
}

fn data_url_to_bytes(url: &str) -> Option<Vec<u8>> {
    let (_, b64) = url.split_once(",")?;
    base64::engine::general_purpose::STANDARD.decode(b64).ok()
}

#[tauri::command]
pub fn save_project(payload: ProjectSavePayload) -> Result<String, String> {
    let target = Path::new(&payload.path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let mut zip_buf = Cursor::new(Vec::<u8>::new());
    {
        let mut zip = ZipWriter::new(&mut zip_buf);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        zip.start_file("manifest.json", opts)
            .map_err(|e| e.to_string())?;
        zip.write_all(payload.manifest_json.as_bytes())
            .map_err(|e| e.to_string())?;

        if let Some(ref thumb) = payload.thumbnail_data_url {
            if let Some(bytes) = data_url_to_bytes(thumb) {
                zip.start_file("preview.png", opts)
                    .map_err(|e| e.to_string())?;
                zip.write_all(&bytes).map_err(|e| e.to_string())?;
            }
        }
        zip.finish().map_err(|e| e.to_string())?;
    }

    let zip_bytes = zip_buf.into_inner();
    let tmp_path = target.with_extension("artmaru.tmp");
    {
        let mut out = File::create(&tmp_path).map_err(|e| e.to_string())?;
        out.write_all(ARTMARU_MAGIC).map_err(|e| e.to_string())?;
        out.write_all(&zip_bytes).map_err(|e| e.to_string())?;
        out.sync_all().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp_path, target).map_err(|e| e.to_string())?;
    Ok(payload.path)
}

#[tauri::command]
pub fn load_project(path: String) -> Result<ProjectLoadResult, String> {
    let raw = fs::read(&path).map_err(|e| format!("프로젝트 열기 실패: {}", e))?;
    let zip_slice = if raw.starts_with(ARTMARU_MAGIC) {
        &raw[ARTMARU_MAGIC.len()..]
    } else {
        &raw[..]
    };

    // Fallback for plain JSON files
    if zip_slice.first() == Some(&b'{') {
        let manifest_json =
            String::from_utf8(zip_slice.to_vec()).map_err(|e| e.to_string())?;
        return Ok(ProjectLoadResult {
            path,
            manifest_json,
            thumbnail_data_url: None,
        });
    }

    let mut archive =
        ZipArchive::new(Cursor::new(zip_slice)).map_err(|e| format!("손상된 프로젝트 파일: {}", e))?;

    let mut manifest_json = String::new();
    archive
        .by_name("manifest.json")
        .map_err(|_| "manifest.json을 찾을 수 없습니다.".to_string())?
        .read_to_string(&mut manifest_json)
        .map_err(|e| e.to_string())?;

    let thumbnail_data_url = archive.by_name("preview.png").ok().and_then(|mut f| {
        let mut bytes = Vec::new();
        f.read_to_end(&mut bytes).ok()?;
        let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
        Some(format!("data:image/png;base64,{}", encoded))
    });

    Ok(ProjectLoadResult {
        path,
        manifest_json,
        thumbnail_data_url,
    })
}

#[tauri::command]
pub fn save_autosave(manifest_json: String) -> Result<(), String> {
    let dir = app_data_dir().join("Autosave");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    fs::write(dir.join("recovery.json"), manifest_json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn load_autosave() -> Result<Option<String>, String> {
    let p = app_data_dir().join("Autosave").join("recovery.json");
    if !p.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(p).map_err(|e| e.to_string())?;
    Ok(Some(content))
}

#[tauri::command]
pub fn clear_autosave() -> Result<(), String> {
    let p = app_data_dir().join("Autosave").join("recovery.json");
    if p.exists() {
        let _ = fs::remove_file(p);
    }
    Ok(())
}
