use crate::settings::app_data_dir;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};
use unicode_normalization::UnicodeNormalization;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedFontItem {
    pub id: String,
    pub family: String,
    pub display_name: String,
    pub family_name: String,
    pub weight_label: String,
    pub supported_weights: Vec<u16>,
    pub is_variable: bool,
    pub category: String,
    pub file_name: String,
    pub path: String,
    pub source: String, // "embedded" | "google"
    pub format: String, // "truetype" | "opentype"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedFontCategory {
    pub name: String,
    pub fonts: Vec<EmbeddedFontItem>,
}

fn find_fonts_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        for candidate in ["Fonts", "fonts"] {
            let p = res_dir.join(candidate);
            if p.is_dir() {
                return Some(p);
            }
        }
        // macOS bundle Resources/Fonts fallback
        let mac_res = res_dir.join("Resources").join("Fonts");
        if mac_res.is_dir() {
            return Some(mac_res);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            let mac_res = parent.join("../Resources/Fonts");
            if mac_res.is_dir() {
                return Some(mac_res);
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        for candidate in [
            cwd.join("Fonts"),
            cwd.join("fonts"),
            cwd.join("../Fonts"),
            cwd.join("../fonts"),
        ] {
            if candidate.is_dir() {
                return Some(candidate);
            }
        }
    }
    None
}

fn nfc(s: &str) -> String {
    s.nfc().collect::<String>()
}

fn split_family_and_weight(display: &str) -> (String, String, Option<u16>) {
    let suffixes: [(&str, &str, u16); 15] = [
        (" Extra Light", "Extra Light", 200),
        (" Extra Bold", "Extra Bold", 800),
        (" Semi Bold", "Semi Bold", 600),
        (" SemiBold", "SemiBold", 600),
        (" Medium", "Medium", 500),
        (" Regular", "Regular", 400),
        (" Light", "Light", 300),
        (" Thin", "Thin", 100),
        (" Bold", "Bold", 700),
        (" Black", "Black", 900),
        (" Heavy", "Heavy", 900),
        (" B", "Bold (B)", 700),
        (" M", "Medium (M)", 500),
        (" L", "Light (L)", 300),
        (" R", "Regular (R)", 400),
    ];
    for (suffix, label, weight) in suffixes {
        if let Some(prefix) = display.strip_suffix(suffix) {
            let fam = prefix.trim();
            if !fam.is_empty() {
                return (fam.to_string(), label.to_string(), Some(weight));
            }
        }
    }
    for (ch, label, weight) in [
        ("B", "Bold (B)", 700),
        ("M", "Medium (M)", 500),
        ("L", "Light (L)", 300),
        ("R", "Regular (R)", 400),
    ] {
        let needle = format!("체{}", ch);
        if display.ends_with(&needle) {
            let chars: Vec<char> = display.chars().collect();
            let fam: String = chars[..chars.len() - 1].iter().collect();
            return (fam, label.to_string(), Some(weight));
        }
    }
    (display.to_string(), "Regular".to_string(), None)
}

fn snap_weight_to_css(raw: u16) -> u16 {
    let clamped = raw.clamp(100, 900);
    let rounded = ((clamped + 50) / 100) * 100;
    rounded.clamp(100, 900)
}

fn inspect_sfnt_weights(path: &Path) -> (Vec<u16>, bool) {
    let Ok(data) = fs::read(path) else {
        return (vec![400], false);
    };
    if data.len() < 12 {
        return (vec![400], false);
    }
    let sfnt_ver = &data[0..4];
    let valid_sfnt = sfnt_ver == [0x00, 0x01, 0x00, 0x00]
        || sfnt_ver == b"OTTO"
        || sfnt_ver == b"true"
        || sfnt_ver == b"typ1";
    if !valid_sfnt {
        return (vec![400], false);
    }
    let num_tables = u16::from_be_bytes([data[4], data[5]]) as usize;
    let mut fvar_range: Option<(usize, usize)> = None;
    let mut os2_range: Option<(usize, usize)> = None;

    for i in 0..num_tables {
        let off = 12 + i * 16;
        if off + 16 > data.len() {
            break;
        }
        let tag = &data[off..off + 4];
        let tbl_off = u32::from_be_bytes([data[off + 8], data[off + 9], data[off + 10], data[off + 11]]) as usize;
        let tbl_len = u32::from_be_bytes([data[off + 12], data[off + 13], data[off + 14], data[off + 15]]) as usize;
        if tag == b"fvar" {
            fvar_range = Some((tbl_off, tbl_len));
        } else if tag == b"OS/2" {
            os2_range = Some((tbl_off, tbl_len));
        }
    }

    if let Some((fvar_off, _)) = fvar_range {
        if fvar_off + 12 <= data.len() {
            let axes_off = u16::from_be_bytes([data[fvar_off + 4], data[fvar_off + 5]]) as usize;
            let axis_count = u16::from_be_bytes([data[fvar_off + 8], data[fvar_off + 9]]) as usize;
            let axis_size = u16::from_be_bytes([data[fvar_off + 10], data[fvar_off + 11]]) as usize;
            if axis_size >= 16 {
                for a in 0..axis_count {
                    let aoff = fvar_off + axes_off + a * axis_size;
                    if aoff + 16 > data.len() {
                        break;
                    }
                    if &data[aoff..aoff + 4] == b"wght" {
                        let min_fixed = i32::from_be_bytes([
                            data[aoff + 4],
                            data[aoff + 5],
                            data[aoff + 6],
                            data[aoff + 7],
                        ]);
                        let max_fixed = i32::from_be_bytes([
                            data[aoff + 12],
                            data[aoff + 13],
                            data[aoff + 14],
                            data[aoff + 15],
                        ]);
                        let min_w = (min_fixed as f64) / 65536.0;
                        let max_w = (max_fixed as f64) / 65536.0;
                        let standard: [u16; 9] = [100, 200, 300, 400, 500, 600, 700, 800, 900];
                        let supported: Vec<u16> = standard
                            .into_iter()
                            .filter(|&w| (w as f64) >= min_w - 0.5 && (w as f64) <= max_w + 0.5)
                            .collect();
                        if !supported.is_empty() {
                            return (supported, true);
                        }
                    }
                }
            }
        }
    }

    if let Some((os2_off, _)) = os2_range {
        if os2_off + 6 <= data.len() {
            let weight_class = u16::from_be_bytes([data[os2_off + 4], data[os2_off + 5]]);
            if weight_class > 0 {
                return (vec![snap_weight_to_css(weight_class)], false);
            }
        }
    }

    (vec![400], false)
}

fn font_format_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .as_deref()
    {
        Some("otf") => "opentype",
        _ => "truetype",
    }
}

fn fnv1a_32(s: &str) -> u32 {
    let mut hash: u32 = 0x811c9dc5;
    for b in s.as_bytes() {
        hash ^= *b as u32;
        hash = hash.wrapping_mul(0x01000193);
    }
    hash
}

fn safe_css_family(file_name: &str) -> String {
    let stem = Path::new(file_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("ArtMaruFont");
    let has_non_ascii = stem.chars().any(|c| !c.is_ascii());
    let clean: String = stem
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
        .collect();
    if has_non_ascii {
        format!("AM_{}_{:08x}", clean, fnv1a_32(&nfc(stem)))
    } else {
        format!("AM_{}", clean)
    }
}

#[tauri::command]
pub async fn list_embedded_fonts(app: AppHandle) -> Result<Vec<EmbeddedFontCategory>, String> {
    tauri::async_runtime::spawn_blocking(move || list_embedded_fonts_sync(&app))
        .await
        .map_err(|e| e.to_string())?
}

fn list_embedded_fonts_sync(app: &AppHandle) -> Result<Vec<EmbeddedFontCategory>, String> {
    let Some(dir) = find_fonts_dir(app) else {
        return Ok(Vec::new());
    };

    let mut file_map: HashMap<String, PathBuf> = HashMap::new();
    let entries = fs::read_dir(&dir).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .unwrap_or_default();
        if ext != "ttf" && ext != "otf" {
            continue;
        }
        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
            file_map.insert(nfc(name), path);
        }
    }

    let md_path = dir.join("fonts.md");
    let md_content = fs::read_to_string(&md_path).unwrap_or_default();

    let mut categories: Vec<EmbeddedFontCategory> = Vec::new();
    let mut current_category = "기타".to_string();
    let mut current_items: Vec<EmbeddedFontItem> = Vec::new();

    let flush = |cats: &mut Vec<EmbeddedFontCategory>, name: &str, items: &mut Vec<EmbeddedFontItem>| {
        if !items.is_empty() {
            cats.push(EmbeddedFontCategory {
                name: name.to_string(),
                fonts: std::mem::take(items),
            });
        }
    };

    for raw_line in md_content.lines() {
        let line = raw_line.trim();
        if line.starts_with('#') {
            flush(&mut categories, &current_category, &mut current_items);
            current_category = line.trim_start_matches('#').trim().to_string();
        } else if line.starts_with('*') || line.starts_with('-') {
            let body = line[1..].trim();
            let Some((raw_file, raw_display)) = body.split_once(':') else {
                continue;
            };
            let file_key = nfc(raw_file.trim());
            let mut display = raw_display.trim().to_string();
            // Same typo cleanup as mac-screenshot EmbeddedFontManager.swift
            display = display
                .replace("Meditm", "Medium")
                .replace("Meduim", "Medium")
                .replace("tvB 즐거운", "tvN 즐거운");

            let Some(font_path) = file_map.get(&file_key) else {
                continue;
            };

            let (family_name, weight_label, explicit_weight) = split_family_and_weight(&display);
            let (inspected_weights, is_variable) = inspect_sfnt_weights(font_path);
            let supported_weights = if is_variable {
                inspected_weights
            } else if let Some(w) = explicit_weight {
                vec![w]
            } else {
                inspected_weights
            };
            let css_family = safe_css_family(&file_key);
            current_items.push(EmbeddedFontItem {
                id: format!("emb:{}", file_key),
                family: css_family,
                display_name: display,
                family_name,
                weight_label,
                supported_weights,
                is_variable,
                category: current_category.clone(),
                file_name: file_key,
                path: font_path.to_string_lossy().to_string(),
                source: "embedded".to_string(),
                format: font_format_for(font_path).to_string(),
            });
        }
    }
    flush(&mut categories, &current_category, &mut current_items);

    // Also include any previously cached Google Fonts
    let google_dir = app_data_dir().join("GoogleFonts");
    if google_dir.is_dir() {
        let mut google_items = Vec::new();
        if let Ok(entries) = fs::read_dir(&google_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                let ext = p
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|s| s.to_lowercase())
                    .unwrap_or_default();
                if ext == "ttf" || ext == "otf" || ext == "woff2" {
                    let fname = p
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or("")
                        .to_string();
                    let stem = p
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("Google Font")
                        .replace('_', " ");
                    let (supported_weights, is_variable) = inspect_sfnt_weights(&p);
                    google_items.push(EmbeddedFontItem {
                        id: format!("gf:{}", fname),
                        family: stem.clone(),
                        display_name: stem.clone(),
                        family_name: stem,
                        weight_label: "Cached".to_string(),
                        supported_weights,
                        is_variable,
                        category: "Google Fonts (저장됨)".to_string(),
                        file_name: fname,
                        path: p.to_string_lossy().to_string(),
                        source: "google".to_string(),
                        format: if ext == "woff2" {
                            "woff2".to_string()
                        } else {
                            font_format_for(&p).to_string()
                        },
                    });
                }
            }
        }
        if !google_items.is_empty() {
            categories.push(EmbeddedFontCategory {
                name: "Google Fonts (저장됨)".to_string(),
                fonts: google_items,
            });
        }
    }

    Ok(categories)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedGoogleFont {
    pub family: String,
    pub path: String,
    pub format: String,
    pub supported_weights: Vec<u16>,
    pub is_variable: bool,
}

#[tauri::command]
pub async fn download_google_font(family: String) -> Result<DownloadedGoogleFont, String> {
    let family_trimmed = family.trim().to_string();
    let encoded = family_trimmed.replace(' ', "+");
    // Use a minimal user-agent ("curl/7.64.1") so Google Fonts returns a single full
    // TrueType (.ttf) file containing complete Korean + Latin glyphs (never EOT or tiny woff2 subsets).
    let client = reqwest::Client::builder()
        .user_agent("curl/7.64.1")
        .build()
        .map_err(|e| e.to_string())?;

    let candidate_urls = [
        format!("https://fonts.googleapis.com/css2?family={}&display=swap", encoded),
        format!("https://fonts.googleapis.com/css?family={}", encoded),
        format!("https://fonts.googleapis.com/css2?family={}:wght@400;700&display=swap", encoded),
    ];

    let mut font_url: Option<String> = None;
    let mut last_err = String::new();
    for css_url in &candidate_urls {
        match client.get(css_url).send().await {
            Ok(resp) if resp.status().is_success() => {
                if let Ok(css) = resp.text().await {
                    let urls: Vec<String> = css
                        .split("url(")
                        .skip(1)
                        .filter_map(|seg| seg.split(')').next())
                        .map(|u| u.trim().trim_matches('\'').trim_matches('"').to_string())
                        .filter(|u| u.starts_with("https://fonts.gstatic.com/"))
                        .collect();
                    let found = urls
                        .iter()
                        .find(|u| u.ends_with(".ttf") || u.ends_with(".otf"))
                        .cloned()
                        .or_else(|| urls.into_iter().next());
                    if let Some(u) = found {
                        font_url = Some(u);
                        break;
                    }
                }
            }
            Ok(resp) => {
                last_err = format!("HTTP {}", resp.status());
            }
            Err(e) => {
                last_err = e.to_string();
            }
        }
    }

    let font_url = font_url.ok_or_else(|| {
        if last_err.is_empty() {
            "Google Fonts에서 글꼴 파일을 찾지 못했습니다.".to_string()
        } else {
            format!("Google Fonts 연결 실패: {}", last_err)
        }
    })?;

    let bytes = client
        .get(&font_url)
        .send()
        .await
        .map_err(|e| format!("글꼴 다운로드 실패: {}", e))?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;

    let ext = if font_url.contains(".otf") {
        "otf"
    } else if font_url.contains(".woff2") {
        "woff2"
    } else {
        "ttf"
    };
    let safe_name: String = family_trimmed
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '_' })
        .collect();
    let dir = app_data_dir().join("GoogleFonts");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    // Remove stale subset .woff2 file if upgrading to full .ttf
    if ext == "ttf" {
        let old_woff2 = dir.join(format!("{}.woff2", safe_name));
        if old_woff2.exists() {
            let _ = fs::remove_file(&old_woff2);
        }
    }
    let out_path = dir.join(format!("{}.{}", safe_name, ext));
    fs::write(&out_path, &bytes).map_err(|e| e.to_string())?;
    let (supported_weights, is_variable) = inspect_sfnt_weights(&out_path);

    Ok(DownloadedGoogleFont {
        family: family_trimmed,
        path: out_path.to_string_lossy().to_string(),
        format: if ext == "woff2" {
            "woff2".to_string()
        } else if ext == "otf" {
            "opentype".to_string()
        } else {
            "truetype".to_string()
        },
        supported_weights,
        is_variable,
    })
}

#[tauri::command]
pub fn delete_google_font(family: String) -> Result<(), String> {
    let safe_name: String = family
        .trim()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '_' })
        .collect();
    let dir = app_data_dir().join("GoogleFonts");
    for ext in ["ttf", "otf", "woff2"] {
        let p = dir.join(format!("{}.{}", safe_name, ext));
        if p.exists() {
            fs::remove_file(&p).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
