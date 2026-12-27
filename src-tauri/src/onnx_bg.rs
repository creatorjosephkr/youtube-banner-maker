use crate::bg_remove::{VisionAnalyzeResponse, VisionExtractRequest, VisionExtractResponse};
use crate::settings::app_data_dir;
use base64::Engine;
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, ImageFormat, Rgba, RgbaImage};
use ort::session::Session;
use ort::value::Tensor;
use serde::Deserialize;
use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::Cursor;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

const DEFAULT_INPUT_SIZE: u32 = 1024;

#[derive(Debug, Deserialize)]
struct BrushStroke {
    #[serde(rename = "isErase")]
    is_erase: bool,
    #[serde(rename = "radiusNormalized")]
    radius_normalized: f64,
    points: Vec<Vec<f64>>,
}

pub fn rmbg_model_path() -> PathBuf {
    app_data_dir().join("Models").join("rmbg.onnx")
}

pub fn rmbg_fp32_model_path() -> PathBuf {
    app_data_dir().join("Models").join("rmbg_fp32.onnx")
}

pub fn birefnet_model_path() -> PathBuf {
    app_data_dir().join("Models").join("birefnet_lite.onnx")
}

pub fn u2net_model_path() -> PathBuf {
    app_data_dir().join("Models").join("u2net.onnx")
}

pub fn has_rmbg_model() -> bool {
    rmbg_model_path().is_file()
}

pub fn has_rmbg_fp32_model() -> bool {
    rmbg_fp32_model_path().is_file()
}

pub fn has_birefnet_model() -> bool {
    birefnet_model_path().is_file()
}

pub fn has_u2net_model() -> bool {
    u2net_model_path().is_file()
}

pub fn active_accelerator() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "DirectML (GPU)"
    }
    #[cfg(not(target_os = "windows"))]
    {
        "CPU (멀티스레드)"
    }
}

fn decode_data_url(url: &str) -> Result<Vec<u8>, String> {
    let (_, b64) = url
        .split_once(',')
        .ok_or_else(|| "유효하지 않은 이미지 데이터입니다.".to_string())?;
    base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())
}

fn encode_rgba_png_data_url(img: &RgbaImage) -> Result<String, String> {
    let mut buf = Vec::new();
    let dyn_img = DynamicImage::ImageRgba8(img.clone());
    dyn_img
        .write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    Ok(format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(buf)
    ))
}

type CachedMask = (u64, String, Vec<f32>, u32, u32);

fn hash_bytes(bytes: &[u8]) -> u64 {
    let mut h = DefaultHasher::new();
    bytes.hash(&mut h);
    h.finish()
}

fn run_rmbg_mask(img: &DynamicImage, image_bytes: &[u8], quality: Option<&str>) -> Result<(Vec<f32>, u32, u32), String> {
    let want_u2net = quality == Some("u2net");
    let want_birefnet = quality == Some("birefnet");
    let want_fp32 = quality == Some("fp32");
    let (model_path, is_birefnet_model, is_u2net_model) = if want_u2net && u2net_model_path().is_file() {
        (u2net_model_path(), false, true)
    } else if want_birefnet && birefnet_model_path().is_file() {
        (birefnet_model_path(), true, false)
    } else if want_fp32 && rmbg_fp32_model_path().is_file() {
        (rmbg_fp32_model_path(), false, false)
    } else if rmbg_model_path().is_file() {
        (rmbg_model_path(), false, false)
    } else if rmbg_fp32_model_path().is_file() {
        (rmbg_fp32_model_path(), false, false)
    } else if u2net_model_path().is_file() {
        (u2net_model_path(), false, true)
    } else {
        (birefnet_model_path(), true, false)
    };
    if !model_path.is_file() {
        return Err(format!(
            "ONNX 모델 파일을 찾을 수 없습니다: {}",
            model_path.to_string_lossy()
        ));
    }

    let model_key = model_path.to_string_lossy().to_string();
    let img_hash = hash_bytes(image_bytes);

    static MASK_CACHE: OnceLock<Mutex<Option<CachedMask>>> = OnceLock::new();
    if let Some((cached_hash, cached_model, cached_mask, cw, ch)) =
        MASK_CACHE.get_or_init(|| Mutex::new(None)).lock().ok().and_then(|g| g.clone())
    {
        if cached_hash == img_hash && cached_model == model_key {
            return Ok((cached_mask, cw, ch));
        }
    }

    static ORT_ENV: OnceLock<Result<ort::environment::Environment, String>> = OnceLock::new();
    let env = ORT_ENV
        .get_or_init(|| {
            ort::init()
                .with_name("artmaru-rmbg")
                .build()
                .map_err(|e| format!("ONNX 환경 초기화 실패: {}", e))
        })
        .as_ref()
        .map_err(|e| e.clone())?;

    static SESSION_CACHE: OnceLock<Mutex<HashMap<String, Session>>> = OnceLock::new();
    let cache = SESSION_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let mut guard = cache
        .lock()
        .map_err(|_| "ONNX 세션 락 실패".to_string())?;
    if !guard.contains_key(&model_key) {
        let mut builder = Session::builder(env)
            .map_err(|e| format!("ONNX 세션 초기화 실패: {}", e))?
            .with_intra_threads(std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4))
            .map_err(|e| format!("ONNX 스레드 설정 실패: {}", e))?;

        #[cfg(not(target_os = "windows"))]
        {
            builder = builder
                .with_auto_device(ort::session::builder::AutoDevicePolicy::PreferCPU)
                .map_err(|e| format!("ONNX 실행 공급자 설정 실패: {}", e))?;
        }

        #[cfg(target_os = "windows")]
        {
            if let Ok(b) = builder.clone().with_execution_providers([
                ort::ep::DirectML::default().build(),
                ort::ep::CPU::default().build(),
            ]) {
                builder = b;
            }
        }

        let session = builder
            .commit_from_file(&model_path)
            .map_err(|e| format!("ONNX 모델 로드 실패: {}", e))?;
        guard.insert(model_key.clone(), session);
    }
    let session = guard.get_mut(&model_key).unwrap();

    // Inspect expected H, W from model input; U2-Net uses 320x320, RMBG-1.4 / BiRefNet use 1024x1024.
    let (in_w, in_h) = if is_u2net_model {
        (320u32, 320u32)
    } else {
        (DEFAULT_INPUT_SIZE, DEFAULT_INPUT_SIZE)
    };
    let resized = img.resize_exact(in_w, in_h, FilterType::Triangle).to_rgb8();

    let hw = (in_w * in_h) as usize;
    let mut input_data = vec![0f32; 3 * hw];
    if is_birefnet_model || is_u2net_model {
        // ImageNet normalization for BiRefNet & U2-Net
        for (i, p) in resized.pixels().enumerate() {
            input_data[i] = (p[0] as f32 / 255.0 - 0.485) / 0.229;
            input_data[hw + i] = (p[1] as f32 / 255.0 - 0.456) / 0.224;
            input_data[2 * hw + i] = (p[2] as f32 / 255.0 - 0.406) / 0.225;
        }
    } else {
        // Standard RMBG-1.4 normalization: (x / 255.0) - 0.5
        for (i, p) in resized.pixels().enumerate() {
            input_data[i] = p[0] as f32 / 255.0 - 0.5;
            input_data[hw + i] = p[1] as f32 / 255.0 - 0.5;
            input_data[2 * hw + i] = p[2] as f32 / 255.0 - 0.5;
        }
    }

    let input_tensor = Tensor::from_array(([1usize, 3, in_h as usize, in_w as usize], input_data))
        .map_err(|e| format!("입력 텐서 생성 실패: {}", e))?;

    let outputs = session
        .run(ort::inputs![input_tensor])
        .map_err(|e| format!("ONNX 추론 실행 실패: {}", e))?;

    let (shape, data) = outputs[0]
        .try_extract_tensor::<f32>()
        .map_err(|e| format!("출력 텐서 추출 실패: {}", e))?;

    // Support shapes [1, 1, H, W], [1, H, W], or [H, W]
    let dims: Vec<i64> = shape.iter().copied().collect();
    let (mh, mw) = match dims.len() {
        4 => (dims[2].max(1) as u32, dims[3].max(1) as u32),
        3 => (dims[1].max(1) as u32, dims[2].max(1) as u32),
        2 => (dims[0].max(1) as u32, dims[1].max(1) as u32),
        _ => (in_h, in_w),
    };

    let count = (mw * mh) as usize;
    let slice = &data[..data.len().min(count)];
    let mut min_v = f32::INFINITY;
    let mut max_v = f32::NEG_INFINITY;
    for &v in slice {
        if v < min_v {
            min_v = v;
        }
        if v > max_v {
            max_v = v;
        }
    }
    let mut norm = vec![0f32; count];
    if is_birefnet_model && (min_v < -0.1 || max_v > 1.1) {
        // BiRefNet outputs raw logits — apply sigmoid
        for (i, &v) in slice.iter().enumerate() {
            norm[i] = (1.0 / (1.0 + (-v).exp())).clamp(0.0, 1.0);
        }
    } else {
        let span = (max_v - min_v).max(1e-6);
        for (i, &v) in slice.iter().enumerate() {
            norm[i] = ((v - min_v) / span).clamp(0.0, 1.0);
        }
    }

    // Resize mask back to original image dimensions with bilinear interpolation
    let (orig_w, orig_h) = img.dimensions();
    let mut full_mask = vec![0f32; (orig_w * orig_h) as usize];
    for y in 0..orig_h {
        let fy = (y as f32 + 0.5) * (mh as f32 / orig_h as f32) - 0.5;
        let y0 = fy.floor().clamp(0.0, (mh - 1) as f32) as u32;
        let y1 = (y0 + 1).min(mh - 1);
        let wy = (fy - y0 as f32).clamp(0.0, 1.0);
        for x in 0..orig_w {
            let fx = (x as f32 + 0.5) * (mw as f32 / orig_w as f32) - 0.5;
            let x0 = fx.floor().clamp(0.0, (mw - 1) as f32) as u32;
            let x1 = (x0 + 1).min(mw - 1);
            let wx = (fx - x0 as f32).clamp(0.0, 1.0);

            let v00 = norm[(y0 * mw + x0) as usize];
            let v10 = norm[(y0 * mw + x1) as usize];
            let v01 = norm[(y1 * mw + x0) as usize];
            let v11 = norm[(y1 * mw + x1) as usize];
            let top = v00 + (v10 - v00) * wx;
            let bot = v01 + (v11 - v01) * wx;
            full_mask[(y * orig_w + x) as usize] = top + (bot - top) * wy;
        }
    }

    if let Ok(mut mg) = MASK_CACHE.get_or_init(|| Mutex::new(None)).lock() {
        *mg = Some((img_hash, model_key, full_mask.clone(), orig_w, orig_h));
    }

    Ok((full_mask, orig_w, orig_h))
}

fn morph_mask(mask: &[f32], w: u32, h: u32, radius: i32, dilate: bool) -> Vec<f32> {
    if radius <= 0 {
        return mask.to_vec();
    }
    let wi = w as i32;
    let hi = h as i32;
    let mut tmp = vec![0f32; mask.len()];
    let mut out = vec![0f32; mask.len()];

    // Horizontal pass
    for y in 0..hi {
        for x in 0..wi {
            let mut acc = if dilate { 0.0f32 } else { 1.0f32 };
            let x_start = (x - radius).max(0);
            let x_end = (x + radius).min(wi - 1);
            for xx in x_start..=x_end {
                let v = mask[(y * wi + xx) as usize];
                acc = if dilate { acc.max(v) } else { acc.min(v) };
            }
            tmp[(y * wi + x) as usize] = acc;
        }
    }
    // Vertical pass
    for y in 0..hi {
        let y_start = (y - radius).max(0);
        let y_end = (y + radius).min(hi - 1);
        for x in 0..wi {
            let mut acc = if dilate { 0.0f32 } else { 1.0f32 };
            for yy in y_start..=y_end {
                let v = tmp[(yy * wi + x) as usize];
                acc = if dilate { acc.max(v) } else { acc.min(v) };
            }
            out[(y * wi + x) as usize] = acc;
        }
    }
    out
}

fn box_blur_mask(mask: &[f32], w: u32, h: u32, radius: i32) -> Vec<f32> {
    if radius <= 0 {
        return mask.to_vec();
    }
    let wi = w as i32;
    let hi = h as i32;
    let mut tmp = vec![0f32; mask.len()];
    let mut out = vec![0f32; mask.len()];

    for y in 0..hi {
        for x in 0..wi {
            let x_start = (x - radius).max(0);
            let x_end = (x + radius).min(wi - 1);
            let mut sum = 0.0f32;
            let mut cnt = 0.0f32;
            for xx in x_start..=x_end {
                sum += mask[(y * wi + xx) as usize];
                cnt += 1.0;
            }
            tmp[(y * wi + x) as usize] = sum / cnt.max(1.0);
        }
    }
    for y in 0..hi {
        let y_start = (y - radius).max(0);
        let y_end = (y + radius).min(hi - 1);
        for x in 0..wi {
            let mut sum = 0.0f32;
            let mut cnt = 0.0f32;
            for yy in y_start..=y_end {
                sum += tmp[(yy * wi + x) as usize];
                cnt += 1.0;
            }
            out[(y * wi + x) as usize] = sum / cnt.max(1.0);
        }
    }
    out
}

fn apply_brush_strokes(mask: &mut [f32], w: u32, h: u32, brush_json: &str) {
    let strokes: Vec<BrushStroke> = match serde_json::from_str(brush_json) {
        Ok(s) => s,
        Err(_) => return,
    };
    let wi = w as i32;
    let hi = h as i32;
    for s in strokes {
        let r = (s.radius_normalized * w as f64).max(2.0) as f32;
        let r2 = r * r;
        let val = if s.is_erase { 0.0f32 } else { 1.0f32 };
        for pt in s.points {
            if pt.len() < 2 {
                continue;
            }
            let cx = (pt[0] * w as f64) as f32;
            let cy = (pt[1] * h as f64) as f32;
            let x0 = ((cx - r).floor() as i32).max(0);
            let x1 = ((cx + r).ceil() as i32).min(wi - 1);
            let y0 = ((cy - r).floor() as i32).max(0);
            let y1 = ((cy + r).ceil() as i32).min(hi - 1);
            for y in y0..=y1 {
                let dy = y as f32 - cy;
                for x in x0..=x1 {
                    let dx = x as f32 - cx;
                    if dx * dx + dy * dy <= r2 {
                        mask[(y * wi + x) as usize] = val;
                    }
                }
            }
        }
    }
}

pub fn analyze_onnx(image_data_url: &str, quality: Option<&str>) -> Result<VisionAnalyzeResponse, String> {
    let bytes = decode_data_url(image_data_url)?;
    let img = image::load_from_memory(&bytes).map_err(|e| format!("이미지 디코드 실패: {}", e))?;
    let (mask, w, h) = run_rmbg_mask(&img, &bytes, quality)?;

    let mut overlay = RgbaImage::new(w, h);
    let mut min_x = w;
    let mut min_y = h;
    let mut max_x = 0u32;
    let mut max_y = 0u32;
    for y in 0..h {
        for x in 0..w {
            let m = mask[(y * w + x) as usize];
            if m > 0.5 {
                overlay.put_pixel(x, y, Rgba([56, 189, 248, 90]));
                min_x = min_x.min(x);
                min_y = min_y.min(y);
                max_x = max_x.max(x);
                max_y = max_y.max(y);
            }
        }
    }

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

    let overlay_data_url = encode_rgba_png_data_url(&overlay)?;
    let mask_u8: Vec<u8> = mask.iter().map(|&v| (v * 255.0).round() as u8).collect();
    let mask_base64 = base64::engine::general_purpose::STANDARD.encode(&mask_u8);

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
        backend: "onnx-local".to_string(),
    })
}

pub fn extract_onnx(req: &VisionExtractRequest) -> Result<VisionExtractResponse, String> {
    let bytes = decode_data_url(&req.image_data_url)?;
    let img = image::load_from_memory(&bytes).map_err(|e| format!("이미지 디코드 실패: {}", e))?;
    let rgba = img.to_rgba8();
    let (mut mask, w, h) = run_rmbg_mask(&img, &bytes, req.onnx_quality.as_deref())?;

    if req.edge_shift.abs() >= 0.5 {
        let r = req.edge_shift.abs().round() as i32;
        mask = morph_mask(&mask, w, h, r, req.edge_shift > 0.0);
    }

    if (req.threshold - 0.5).abs() >= 0.005 {
        let t = req.threshold as f32;
        for m in mask.iter_mut() {
            *m = ((*m - t) * 4.0 + 0.5).clamp(0.0, 1.0);
        }
    }

    if req.feather >= 0.5 {
        let r = req.feather.round() as i32;
        mask = box_blur_mask(&mask, w, h, r);
    }

    if let Some(ref bjson) = req.brush_strokes_json {
        if !bjson.is_empty() && bjson != "[]" {
            apply_brush_strokes(&mut mask, w, h, bjson);
        }
    }

    let mut out = RgbaImage::new(w, h);
    let mut min_x = w;
    let mut min_y = h;
    let mut max_x = 0u32;
    let mut max_y = 0u32;
    for y in 0..h {
        for x in 0..w {
            let mut p = *rgba.get_pixel(x, y);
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

    let fw = final_img.width();
    let fh = final_img.height();
    let image_data_url = encode_rgba_png_data_url(&final_img)?;

    Ok(VisionExtractResponse {
        image_data_url,
        crop_rect,
        width: fw,
        height: fh,
    })
}

#[tauri::command]
pub async fn download_rmbg_model(quality: Option<String>) -> Result<String, String> {
    let (dest, url) = match quality.as_deref() {
        Some("u2net") => (
            u2net_model_path(),
            "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx",
        ),
        Some("birefnet") => (
            birefnet_model_path(),
            "https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model.onnx",
        ),
        Some("fp32") => (
            rmbg_fp32_model_path(),
            "https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model.onnx",
        ),
        _ => (
            rmbg_model_path(),
            "https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model_quantized.onnx",
        ),
    };
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("폴더 생성 실패: {}", e))?;
    }
    let resp = reqwest::get(url)
        .await
        .map_err(|e| format!("다운로드 요청 실패: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("다운로드 실패 (HTTP {})", resp.status()));
    }
    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("데이터 수신 실패: {}", e))?;
    let tmp = dest.with_extension("onnx.tmp");
    fs::write(&tmp, &bytes).map_err(|e| format!("파일 저장 실패: {}", e))?;
    fs::rename(&tmp, &dest).map_err(|e| format!("파일 이동 실패: {}", e))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
pub fn list_onnx_models() -> Vec<serde_json::Value> {
    let entries = [
        ("fast", "RMBG-1.4 경량 (Quantized)", rmbg_model_path()),
        ("fp32", "RMBG-1.4 고정밀 (FP32)", rmbg_fp32_model_path()),
        ("birefnet", "BiRefNet Lite (FP32)", birefnet_model_path()),
        ("u2net", "U2-Net (rembg)", u2net_model_path()),
    ];
    entries
        .into_iter()
        .map(|(id, label, path)| {
            let meta = fs::metadata(&path).ok();
            let installed = meta.as_ref().map(|m| m.is_file()).unwrap_or(false);
            let size_bytes = meta.map(|m| m.len()).unwrap_or(0);
            serde_json::json!({
                "id": id,
                "label": label,
                "installed": installed,
                "sizeBytes": size_bytes,
                "path": path.to_string_lossy().to_string(),
            })
        })
        .collect()
}

#[tauri::command]
pub fn delete_rmbg_model(quality: String) -> Result<(), String> {
    let path = match quality.as_str() {
        "u2net" => u2net_model_path(),
        "birefnet" => birefnet_model_path(),
        "fp32" => rmbg_fp32_model_path(),
        "fast" => rmbg_model_path(),
        other => return Err(format!("알 수 없는 모델 ID: {}", other)),
    };
    if path.is_file() {
        fs::remove_file(&path).map_err(|e| format!("모델 삭제 실패: {}", e))?;
    }
    Ok(())
}
