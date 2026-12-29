use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::settings::app_data_dir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomTemplateSummary {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub thumbnail_data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CustomTemplateRecord {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub thumbnail_data_url: String,
    pub document_json: String,
}

fn templates_dir() -> PathBuf {
    let dir = app_data_dir().join("custom_templates");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn sanitize_id(id: &str) -> Result<String, String> {
    let clean = id.trim();
    if clean.is_empty()
        || !clean
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("올바르지 않은 템플릿 ID입니다.".to_string());
    }
    Ok(clean.to_string())
}

fn now_iso_like() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{}", secs)
}

#[tauri::command]
pub async fn list_custom_templates() -> Result<Vec<CustomTemplateSummary>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let dir = templates_dir();
        let mut items: Vec<(u64, CustomTemplateSummary)> = Vec::new();
        let entries = fs::read_dir(&dir).map_err(|e| e.to_string())?;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("json") {
                continue;
            }
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(rec) = serde_json::from_str::<CustomTemplateRecord>(&content) {
                    let sort_ts = rec.created_at.parse::<u64>().unwrap_or(0);
                    items.push((
                        sort_ts,
                        CustomTemplateSummary {
                            id: rec.id,
                            name: rec.name,
                            created_at: rec.created_at,
                            thumbnail_data_url: rec.thumbnail_data_url,
                        },
                    ));
                }
            }
        }
        items.sort_by(|a, b| b.0.cmp(&a.0));
        Ok(items.into_iter().map(|(_, s)| s).collect())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_custom_template(
    name: String,
    document_json: String,
    thumbnail_data_url: String,
) -> Result<CustomTemplateSummary, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let trimmed_name = name.trim();
        let final_name = if trimmed_name.is_empty() {
            "내 템플릿".to_string()
        } else {
            trimmed_name.to_string()
        };
        let id = format!("custom-{}", uuid::Uuid::new_v4());
        let created_at = now_iso_like();
        let record = CustomTemplateRecord {
            id: id.clone(),
            name: final_name.clone(),
            created_at: created_at.clone(),
            thumbnail_data_url: thumbnail_data_url.clone(),
            document_json,
        };
        let path = templates_dir().join(format!("{}.json", id));
        let json = serde_json::to_string(&record).map_err(|e| e.to_string())?;
        fs::write(&path, json).map_err(|e| format!("템플릿 저장 실패: {}", e))?;

        Ok(CustomTemplateSummary {
            id,
            name: final_name,
            created_at,
            thumbnail_data_url,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn load_custom_template(id: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let safe_id = sanitize_id(&id)?;
        let path = templates_dir().join(format!("{}.json", safe_id));
        let content =
            fs::read_to_string(&path).map_err(|e| format!("템플릿을 불러오지 못했습니다: {}", e))?;
        let rec: CustomTemplateRecord =
            serde_json::from_str(&content).map_err(|e| format!("템플릿 파싱 오류: {}", e))?;
        Ok(rec.document_json)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn delete_custom_template(id: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let safe_id = sanitize_id(&id)?;
        let path = templates_dir().join(format!("{}.json", safe_id));
        if path.is_file() {
            fs::remove_file(&path).map_err(|e| format!("템플릿 삭제 실패: {}", e))?;
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}
