use base64::Engine;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisionAnalyzeResponse {
    pub width: u32,
    pub height: u32,
    pub mask_width: u32,
    pub mask_height: u32,
    pub instance_ids: Vec<i32>,
    pub instance_bounds: HashMap<String, Vec<f64>>,
    pub overlay_data_url: String,
    pub thumbnails: HashMap<String, String>,
    pub mask_base64: String,
    pub backend: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisionExtractRequest {
    pub image_data_url: String,
    pub instance_ids: Vec<i32>,
    pub threshold: f64,
    pub edge_shift: f64,
    pub feather: f64,
    pub trim: bool,
    pub brush_strokes_json: Option<String>,
    pub roi: Option<Vec<f64>>,
    pub backend: Option<String>,
    pub onnx_quality: Option<String>,
    pub rembg_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisionExtractResponse {
    pub image_data_url: String,
    pub crop_rect: Vec<f64>,
    pub width: u32,
    pub height: u32,
}

fn find_vision_helper(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        for rel in ["vision-helper", "Resources/vision-helper", "bin/vision-helper"] {
            let p = res_dir.join(rel);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            for rel in ["vision-helper", "../Resources/vision-helper"] {
                let p = parent.join(rel);
                if p.is_file() {
                    return Some(p);
                }
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        for rel in [
            "native/vision-helper/.build/release/vision-helper",
            "../native/vision-helper/.build/release/vision-helper",
        ] {
            let p = cwd.join(rel);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

fn decode_data_url(url: &str) -> Result<Vec<u8>, String> {
    let (_, b64) = url
        .split_once(',')
        .ok_or_else(|| "유효하지 않은 이미지 데이터입니다.".to_string())?;
    base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())
}

fn encode_png_data_url(path: &PathBuf) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    Ok(format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

#[tauri::command]
pub fn check_bg_remove_backend(app: AppHandle) -> Result<serde_json::Value, String> {
    let helper = if cfg!(target_os = "macos") {
        find_vision_helper(&app)
    } else {
        None
    };
    let has_vision = helper.is_some();
    let onnx_model = crate::onnx_bg::rmbg_model_path();
    let has_onnx = crate::onnx_bg::has_rmbg_model();
    let has_onnx_fp32 = crate::onnx_bg::has_rmbg_fp32_model();
    let has_birefnet = crate::onnx_bg::has_birefnet_model();
    let has_u2net = crate::onnx_bg::has_u2net_model();
    let has_rembg_api = !crate::settings::load_settings_internal()
        .rembg_api_key
        .trim()
        .is_empty();
    let default_backend = if has_vision {
        "apple-vision"
    } else if has_onnx || has_onnx_fp32 || has_birefnet || has_u2net {
        "onnx-local"
    } else if has_rembg_api {
        "rembg-api"
    } else {
        "canvas-chroma"
    };
    Ok(serde_json::json!({
        "available": true,
        "backend": default_backend,
        "hasVision": has_vision,
        "hasOnnx": has_onnx,
        "hasOnnxFp32": has_onnx_fp32,
        "hasBirefnet": has_birefnet,
        "hasU2net": has_u2net,
        "hasRembgApi": has_rembg_api,
        "onnxAccelerator": crate::onnx_bg::active_accelerator(),
        "helperPath": helper.map(|p| p.to_string_lossy().to_string()),
        "onnxModelPath": onnx_model.to_string_lossy().to_string(),
        "message": if has_vision && has_onnx {
            "Apple Vision 및 로컬 ONNX(rmbg.onnx) AI 엔진 모두 사용 가능"
        } else if has_vision {
            "macOS 14+ Apple Vision 온디바이스 개체 인식 사용 가능"
        } else if has_onnx {
            "로컬 ONNX(rmbg.onnx) 배경 제거 모델 준비됨"
        } else {
            "내장 스마트 색상/브러시 배경 제거 즉시 사용 가능 (Models/rmbg.onnx 추가 시 AI 자동 전환)"
        }
    }))
}

async fn call_rembg_api(image_data_url: &str, subject_type: Option<&str>) -> Result<Vec<u8>, String> {
    let api_key = crate::settings::load_settings_internal()
        .rembg_api_key
        .trim()
        .to_string();
    if api_key.is_empty() {
        return Err("환경 설정에서 RemBG API Key를 먼저 입력해 주세요.".to_string());
    }
    let img_bytes = decode_data_url(image_data_url)?;
    let part = reqwest::multipart::Part::bytes(img_bytes)
        .file_name("image.png")
        .mime_str("image/png")
        .map_err(|e| format!("요청 생성 실패: {}", e))?;
    let mut form = reqwest::multipart::Form::new()
        .part("image", part)
        .text("format", "png");
    if let Some(t) = subject_type {
        let t = t.trim();
        if !t.is_empty() && t != "auto" {
            form = form.text("type", t.to_string());
        }
    }
    let client = reqwest::Client::new();
    let resp = client
        .post("https://api.rembg.com/rmbg")
        .header("x-api-key", api_key)
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("RemBG API 요청 실패: {}", e))?;
    let status = resp.status();
    if !status.is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("RemBG API 오류 (HTTP {}): {}", status, body.trim()));
    }
    resp.bytes()
        .await
        .map(|b| b.to_vec())
        .map_err(|e| format!("RemBG API 응답 수신 실패: {}", e))
}

fn build_analyze_from_rgba(png_bytes: &[u8], backend_name: &str) -> Result<VisionAnalyzeResponse, String> {
    use image::{ImageFormat, Rgba, RgbaImage};
    use std::io::Cursor;

    let img = image::load_from_memory(png_bytes)
        .map_err(|e| format!("결과 이미지 디코드 실패: {}", e))?
        .to_rgba8();
    let (w, h) = img.dimensions();
    let mut overlay = RgbaImage::new(w, h);
    let mut mask_u8 = vec![0u8; (w * h) as usize];
    let mut min_x = w;
    let mut min_y = h;
    let mut max_x = 0u32;
    let mut max_y = 0u32;
    for y in 0..h {
        for x in 0..w {
            let a = img.get_pixel(x, y)[3];
            mask_u8[(y * w + x) as usize] = a;
            if a > 127 {
                overlay.put_pixel(x, y, Rgba([56, 189, 248, 90]));
                min_x = min_x.min(x);
                min_y = min_y.min(y);
                max_x = max_x.max(x);
                max_y = max_y.max(y);
            }
        }
    }
    let mut overlay_buf = Vec::new();
    image::DynamicImage::ImageRgba8(overlay)
        .write_to(&mut Cursor::new(&mut overlay_buf), ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    let overlay_data_url = format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(overlay_buf)
    );
    let mask_base64 = base64::engine::general_purpose::STANDARD.encode(&mask_u8);
    let mut instance_bounds = HashMap::new();
    let bounds = if max_x >= min_x && max_y >= min_y {
        vec![
            min_x as f64 / w.max(1) as f64,
            min_y as f64 / h.max(1) as f64,
            (max_x - min_x + 1) as f64 / w.max(1) as f64,
            (max_y - min_y + 1) as f64 / h.max(1) as f64,
        ]
    } else {
        vec![0.0, 0.0, 1.0, 1.0]
    };
    instance_bounds.insert("1".to_string(), bounds);

    Ok(VisionAnalyzeResponse {
        width: w,
        height: h,
        mask_width: w,
        mask_height: h,
        instance_ids: vec![1],
        instance_bounds,
        overlay_data_url,
        thumbnails: HashMap::new(),
        mask_base64,
        backend: backend_name.to_string(),
    })
}

fn extract_from_rembg_png(png_bytes: &[u8], req: &VisionExtractRequest) -> Result<VisionExtractResponse, String> {
    use image::{ImageFormat, RgbaImage};
    use std::io::Cursor;

    let orig_bytes = decode_data_url(&req.image_data_url)?;
    let orig = image::load_from_memory(&orig_bytes)
        .map_err(|e| format!("원본 이미지 디코드 실패: {}", e))?
        .to_rgba8();
    let api_img = image::load_from_memory(png_bytes)
        .map_err(|e| format!("API 결과 디코드 실패: {}", e))?
        .to_rgba8();
    let (w, h) = orig.dimensions();
    let api_resized = if api_img.dimensions() != (w, h) {
        image::imageops::resize(&api_img, w, h, image::imageops::FilterType::Triangle)
    } else {
        api_img
    };

    let mut mask = vec![0f32; (w * h) as usize];
    for y in 0..h {
        for x in 0..w {
            mask[(y * w + x) as usize] = api_resized.get_pixel(x, y)[3] as f32 / 255.0;
        }
    }

    if (req.threshold - 0.5).abs() >= 0.005 {
        let t = req.threshold as f32;
        for m in mask.iter_mut() {
            *m = ((*m - t) * 4.0 + 0.5).clamp(0.0, 1.0);
        }
    }

    let mut out = RgbaImage::new(w, h);
    let mut min_x = w;
    let mut min_y = h;
    let mut max_x = 0u32;
    let mut max_y = 0u32;
    for y in 0..h {
        for x in 0..w {
            let mut p = *orig.get_pixel(x, y);
            let a = (mask[(y * w + x) as usize] * p[3] as f32).round().clamp(0.0, 255.0) as u8;
            p[3] = a;
            if a > 8 {
                min_x = min_x.min(x);
                min_y = min_y.min(y);
                max_x = max_x.max(x);
                max_y = max_y.max(y);
            }
            out.put_pixel(x, y, p);
        }
    }

    let (final_img, crop_rect) = if req.trim && max_x >= min_x && max_y >= min_y {
        let cw = max_x - min_x + 1;
        let ch = max_y - min_y + 1;
        let cropped = image::imageops::crop_imm(&out, min_x, min_y, cw, ch).to_image();
        let rect = vec![
            min_x as f64 / w.max(1) as f64,
            min_y as f64 / h.max(1) as f64,
            cw as f64 / w.max(1) as f64,
            ch as f64 / h.max(1) as f64,
        ];
        (cropped, rect)
    } else {
        (out, vec![0.0, 0.0, 1.0, 1.0])
    };

    let mut buf = Vec::new();
    let fw = final_img.width();
    let fh = final_img.height();
    image::DynamicImage::ImageRgba8(final_img)
        .write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    let image_data_url = format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(buf)
    );

    Ok(VisionExtractResponse {
        image_data_url,
        crop_rect,
        width: fw,
        height: fh,
    })
}

#[tauri::command]
pub async fn vision_analyze(
    app: AppHandle,
    image_data_url: String,
    roi: Option<Vec<f64>>,
    backend: Option<String>,
    onnx_quality: Option<String>,
    rembg_type: Option<String>,
) -> Result<VisionAnalyzeResponse, String> {
    if backend.as_deref() == Some("rembg-api") {
        let png_bytes = call_rembg_api(&image_data_url, rembg_type.as_deref()).await?;
        return build_analyze_from_rgba(&png_bytes, "rembg-api");
    }
    let want_onnx = backend.as_deref() == Some("onnx-local");
    if want_onnx {
        if crate::onnx_bg::has_rmbg_model()
            || crate::onnx_bg::has_rmbg_fp32_model()
            || crate::onnx_bg::has_birefnet_model()
            || crate::onnx_bg::has_u2net_model()
        {
            return tauri::async_runtime::spawn_blocking(move || {
                crate::onnx_bg::analyze_onnx(&image_data_url, onnx_quality.as_deref())
            })
            .await
            .map_err(|e| format!("분석 스레드 오류: {}", e))?;
        }
        return Err("로컬 ONNX 모델 파일이 없습니다.".to_string());
    }
    let Some(helper) = find_vision_helper(&app) else {
        if crate::onnx_bg::has_rmbg_model()
            || crate::onnx_bg::has_rmbg_fp32_model()
            || crate::onnx_bg::has_birefnet_model()
            || crate::onnx_bg::has_u2net_model()
        {
            return tauri::async_runtime::spawn_blocking(move || {
                crate::onnx_bg::analyze_onnx(&image_data_url, onnx_quality.as_deref())
            })
            .await
            .map_err(|e| format!("분석 스레드 오류: {}", e))?;
        }
        return Err("Apple Vision 헬퍼 또는 로컬 ONNX 모델을 찾을 수 없습니다.".to_string());
    };

    let tmp_dir = std::env::temp_dir().join(format!("artmaru_vision_{}", Uuid::new_v4()));
    fs::create_dir_all(&tmp_dir).map_err(|e| e.to_string())?;
    let input_path = tmp_dir.join("input.png");
    let out_dir = tmp_dir.join("out");
    fs::write(&input_path, decode_data_url(&image_data_url)?).map_err(|e| e.to_string())?;

    let mut cmd = Command::new(&helper);
    cmd.arg("analyze").arg(&input_path).arg(&out_dir);
    if let Some(r) = roi {
        if r.len() == 4 {
            cmd.arg(format!("{},{},{},{}", r[0], r[1], r[2], r[3]));
        }
    }

    let output = cmd.output().map_err(|e| format!("Vision 실행 실패: {}", e))?;
    if !output.status.success() {
        let _ = fs::remove_dir_all(&tmp_dir);
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(stderr.trim().to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parsed: serde_json::Value =
        serde_json::from_str(&stdout).map_err(|e| format!("Vision 응답 파싱 실패: {}", e))?;

    let overlay_path = PathBuf::from(parsed["overlayPath"].as_str().unwrap_or_default());
    let mask_path = PathBuf::from(parsed["maskPath"].as_str().unwrap_or_default());
    let overlay_data_url = encode_png_data_url(&overlay_path)?;
    let mask_bytes = fs::read(&mask_path).map_err(|e| e.to_string())?;
    let mask_base64 = base64::engine::general_purpose::STANDARD.encode(mask_bytes);

    let mut thumbnails = HashMap::new();
    if let Some(map) = parsed["thumbnails"].as_object() {
        for (k, v) in map {
            if let Some(p) = v.as_str() {
                if let Ok(url) = encode_png_data_url(&PathBuf::from(p)) {
                    thumbnails.insert(k.clone(), url);
                }
            }
        }
    }

    let instance_ids: Vec<i32> = parsed["instanceIDs"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_i64().map(|x| x as i32))
                .collect()
        })
        .unwrap_or_default();

    let mut instance_bounds = HashMap::new();
    if let Some(bmap) = parsed["instanceBounds"].as_object() {
        for (k, v) in bmap {
            if let Some(arr) = v.as_array() {
                let nums: Vec<f64> = arr.iter().filter_map(|n| n.as_f64()).collect();
                if nums.len() == 4 {
                    instance_bounds.insert(k.clone(), nums);
                }
            }
        }
    }

    let _ = fs::remove_dir_all(&tmp_dir);

    Ok(VisionAnalyzeResponse {
        width: parsed["width"].as_u64().unwrap_or(0) as u32,
        height: parsed["height"].as_u64().unwrap_or(0) as u32,
        mask_width: parsed["maskWidth"].as_u64().unwrap_or(0) as u32,
        mask_height: parsed["maskHeight"].as_u64().unwrap_or(0) as u32,
        instance_ids,
        instance_bounds,
        overlay_data_url,
        thumbnails,
        mask_base64,
        backend: "apple-vision".to_string(),
    })
}

#[tauri::command]
pub async fn vision_extract(
    app: AppHandle,
    req: VisionExtractRequest,
) -> Result<VisionExtractResponse, String> {
    if req.backend.as_deref() == Some("rembg-api") {
        let png_bytes = call_rembg_api(&req.image_data_url, req.rembg_type.as_deref()).await?;
        return extract_from_rembg_png(&png_bytes, &req);
    }
    if req.backend.as_deref() == Some("onnx-local") {
        if crate::onnx_bg::has_rmbg_model()
            || crate::onnx_bg::has_rmbg_fp32_model()
            || crate::onnx_bg::has_birefnet_model()
            || crate::onnx_bg::has_u2net_model()
        {
            return tauri::async_runtime::spawn_blocking(move || crate::onnx_bg::extract_onnx(&req))
                .await
                .map_err(|e| format!("추출 스레드 오류: {}", e))?;
        }
        return Err("로컬 ONNX 모델 파일이 없습니다.".to_string());
    }
    let Some(helper) = find_vision_helper(&app) else {
        if crate::onnx_bg::has_rmbg_model()
            || crate::onnx_bg::has_rmbg_fp32_model()
            || crate::onnx_bg::has_birefnet_model()
            || crate::onnx_bg::has_u2net_model()
        {
            return tauri::async_runtime::spawn_blocking(move || crate::onnx_bg::extract_onnx(&req))
                .await
                .map_err(|e| format!("추출 스레드 오류: {}", e))?;
        }
        return Err("Apple Vision 헬퍼 또는 로컬 ONNX(rmbg.onnx) 모델을 찾을 수 없습니다.".to_string());
    };

    let tmp_dir = std::env::temp_dir().join(format!("artmaru_extract_{}", Uuid::new_v4()));
    fs::create_dir_all(&tmp_dir).map_err(|e| e.to_string())?;
    let input_path = tmp_dir.join("input.png");
    let out_path = tmp_dir.join("output.png");
    fs::write(&input_path, decode_data_url(&req.image_data_url)?).map_err(|e| e.to_string())?;

    let brush_arg = if let Some(ref bjson) = req.brush_strokes_json {
        if !bjson.is_empty() && bjson != "[]" {
            let bp = tmp_dir.join("brush.json");
            fs::write(&bp, bjson).map_err(|e| e.to_string())?;
            bp.to_string_lossy().to_string()
        } else {
            String::new()
        }
    } else {
        String::new()
    };

    let roi_arg = req
        .roi
        .as_ref()
        .filter(|r| r.len() == 4)
        .map(|r| format!("{},{},{},{}", r[0], r[1], r[2], r[3]))
        .unwrap_or_default();

    let ids_csv = req
        .instance_ids
        .iter()
        .map(|id| id.to_string())
        .collect::<Vec<_>>()
        .join(",");

    let output = Command::new(&helper)
        .arg("extract")
        .arg(&input_path)
        .arg(&ids_csv)
        .arg(format!("{}", req.threshold))
        .arg(format!("{}", req.edge_shift))
        .arg(format!("{}", req.feather))
        .arg(if req.trim { "1" } else { "0" })
        .arg(&out_path)
        .arg(&brush_arg)
        .arg(&roi_arg)
        .output()
        .map_err(|e| format!("Vision 추출 실패: {}", e))?;

    if !output.status.success() {
        let _ = fs::remove_dir_all(&tmp_dir);
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parsed: serde_json::Value =
        serde_json::from_str(&stdout).map_err(|e| format!("응답 파싱 실패: {}", e))?;
    let image_data_url = encode_png_data_url(&out_path)?;
    let crop_rect: Vec<f64> = parsed["cropRect"]
        .as_array()
        .map(|a| a.iter().filter_map(|v| v.as_f64()).collect())
        .unwrap_or_else(|| vec![0.0, 0.0, 1.0, 1.0]);

    let _ = fs::remove_dir_all(&tmp_dir);

    Ok(VisionExtractResponse {
        image_data_url,
        crop_rect,
        width: parsed["width"].as_u64().unwrap_or(0) as u32,
        height: parsed["height"].as_u64().unwrap_or(0) as u32,
    })
}
