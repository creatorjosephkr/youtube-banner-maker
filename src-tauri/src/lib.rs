use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

mod ai_image;
mod bg_remove;
mod clipart;
mod export;
mod fonts;
mod image_library;
mod onnx_bg;
mod project;
mod settings;
mod templates;
mod youtube;

const BLOG_URL: &str = "https://blog.naver.com/josephk1010";
const GITHUB_URL: &str = "https://github.com/creatorjosephkr/youtube-banner-maker";
const GITHUB_LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/creatorjosephkr/youtube-banner-maker/releases/latest";

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct AppUpdateInfo {
    has_update: bool,
    current_version: String,
    latest_version: String,
    release_name: String,
    body: String,
    release_url: String,
    published_at: String,
}

fn parse_semver(v: &str) -> Vec<u64> {
    v.trim()
        .trim_start_matches(['v', 'V'])
        .split(['-', '+'])
        .next()
        .unwrap_or("")
        .split('.')
        .map(|part| part.trim().parse::<u64>().unwrap_or(0))
        .collect()
}

fn is_newer_version(latest: &str, current: &str) -> bool {
    let l = parse_semver(latest);
    let c = parse_semver(current);
    let max_len = l.len().max(c.len());
    for i in 0..max_len {
        let lv = *l.get(i).unwrap_or(&0);
        let cv = *c.get(i).unwrap_or(&0);
        if lv > cv {
            return true;
        }
        if lv < cv {
            return false;
        }
    }
    false
}

#[tauri::command]
async fn check_app_update(app: tauri::AppHandle) -> Result<Option<AppUpdateInfo>, String> {
    let current_version = app.package_info().version.to_string();
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = match client
        .get(GITHUB_LATEST_RELEASE_API)
        .header(reqwest::header::USER_AGENT, "ArtMaru-Desktop-App")
        .header(reqwest::header::ACCEPT, "application/vnd.github+json")
        .send()
        .await
    {
        Ok(r) => r,
        Err(_) => return Ok(None),
    };

    if !resp.status().is_success() {
        return Ok(None);
    }

    let json: serde_json::Value = match resp.json().await {
        Ok(v) => v,
        Err(_) => return Ok(None),
    };

    let tag_name = json
        .get("tag_name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    if tag_name.is_empty() {
        return Ok(None);
    }

    let latest_version = tag_name.trim_start_matches(['v', 'V']).to_string();
    let has_update = is_newer_version(&latest_version, &current_version);

    let release_name = json
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or(&tag_name)
        .to_string();
    let body = json
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let release_url = json
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or("https://github.com/creatorjosephkr/youtube-banner-maker/releases/latest")
        .to_string();
    let published_at = json
        .get("published_at")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    Ok(Some(AppUpdateInfo {
        has_update,
        current_version,
        latest_version,
        release_name,
        body,
        release_url,
        published_at,
    }))
}

fn open_external_url(url: &str) {
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(url).spawn();
    }
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
}

fn open_user_guide_window(app_handle: &tauri::AppHandle) {
    if let Some(win) = app_handle.get_webview_window("guide") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }

    let builder = WebviewWindowBuilder::new(
        app_handle,
        "guide",
        WebviewUrl::App("index.html?view=guide".into()),
    )
    .title("아트마루(ArtMaru) — 기본 사용방법")
    .inner_size(1140.0, 780.0)
    .min_inner_size(560.0, 520.0)
    .resizable(true)
    .center();

    #[cfg(target_os = "windows")]
    let builder = builder.decorations(false);

    let _ = builder.build();
}

#[tauri::command]
fn open_user_guide(app: tauri::AppHandle) {
    open_user_guide_window(&app);
}

fn open_youtube_connect_guide_window(app_handle: &tauri::AppHandle) {
    if let Some(win) = app_handle.get_webview_window("youtube-guide") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }

    let builder = WebviewWindowBuilder::new(
        app_handle,
        "youtube-guide",
        WebviewUrl::App("index.html?view=youtube-guide".into()),
    )
    .title("아트마루(ArtMaru) — 유튜브 채널 연결 가이드")
    .inner_size(1180.0, 820.0)
    .min_inner_size(640.0, 540.0)
    .resizable(true)
    .center();

    #[cfg(target_os = "windows")]
    let builder = builder.decorations(false);

    let _ = builder.build();
}

#[tauri::command]
fn open_youtube_connect_guide(app: tauri::AppHandle) {
    open_youtube_connect_guide_window(&app);
}

#[tauri::command]
fn open_external_link(url: String) {
    if url.starts_with("https://") || url.starts_with("http://") {
        open_external_url(&url);
    }
}

#[tauri::command]
fn set_window_theme(app: tauri::AppHandle, theme: String) {
    let target_theme = if theme == "light" {
        Some(tauri::Theme::Light)
    } else {
        Some(tauri::Theme::Dark)
    };
    for label in ["main", "guide", "youtube-guide"] {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.set_theme(target_theme);
        }
    }
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let settings_item = MenuItemBuilder::with_id("menu_settings", "환경 설정...")
                .accelerator("CmdOrCtrl+,")
                .build(app)?;
            let toggle_theme_item = MenuItemBuilder::with_id("menu_toggle_theme", "테마 전환 (다크/라이트)")
                .build(app)?;
            let toggle_lang_item = MenuItemBuilder::with_id("menu_toggle_lang", "언어 전환 (Ko/En)")
                .build(app)?;
            let privacy_item = MenuItemBuilder::with_id("menu_privacy", "개인정보처리방침")
                .build(app)?;
            let blog_item = MenuItemBuilder::with_id("menu_blog", "개발자 블로그")
                .build(app)?;
            let github_item = MenuItemBuilder::with_id("menu_github", "개발자 GitHub 저장소")
                .build(app)?;
            let sponsor_item = MenuItemBuilder::with_id("menu_sponsor", "개발자 후원하기")
                .build(app)?;

            let app_submenu = SubmenuBuilder::new(app, "아트마루")
                .about(None)
                .separator()
                .item(&settings_item)
                .item(&toggle_theme_item)
                .item(&toggle_lang_item)
                .separator()
                .item(&privacy_item)
                .item(&blog_item)
                .item(&github_item)
                .item(&PredefinedMenuItem::separator(app)?)
                .item(&sponsor_item)
                .separator()
                .services()
                .separator()
                .hide()
                .hide_others()
                .show_all()
                .separator()
                .quit()
                .build()?;

            let new_item = MenuItemBuilder::with_id("menu_new", "새로 만들기...")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let open_item = MenuItemBuilder::with_id("menu_open", "열기...")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let save_item = MenuItemBuilder::with_id("menu_save", "저장")
                .accelerator("CmdOrCtrl+S")
                .build(app)?;
            let save_as_item = MenuItemBuilder::with_id("menu_save_as", "다른 이름으로 저장...")
                .accelerator("CmdOrCtrl+Shift+S")
                .build(app)?;
            let save_template_item = MenuItemBuilder::with_id("menu_save_template", "내 템플릿으로 저장...")
                .build(app)?;
            let export_item = MenuItemBuilder::with_id("menu_export", "이미지 저장...")
                .accelerator("CmdOrCtrl+E")
                .build(app)?;
            let publish_item = MenuItemBuilder::with_id("menu_publish", "내 유튜브 채널에 등록하기...")
                .build(app)?;

            let file_submenu = SubmenuBuilder::new(app, "파일")
                .item(&new_item)
                .item(&open_item)
                .separator()
                .item(&save_item)
                .item(&save_as_item)
                .item(&save_template_item)
                .separator()
                .item(&export_item)
                .item(&publish_item)
                .build()?;

            let undo_item = MenuItemBuilder::with_id("menu_undo", "실행 취소")
                .accelerator("CmdOrCtrl+Z")
                .build(app)?;
            let redo_item = MenuItemBuilder::with_id("menu_redo", "다시 실행")
                .accelerator("CmdOrCtrl+Shift+Z")
                .build(app)?;
            let dup_item = MenuItemBuilder::with_id("menu_duplicate", "선택 개체 복제")
                .accelerator("CmdOrCtrl+D")
                .build(app)?;
            let del_item = MenuItemBuilder::with_id("menu_delete", "선택 개체 삭제")
                .build(app)?;
            let group_item = MenuItemBuilder::with_id("menu_group", "그룹 묶기")
                .accelerator("CmdOrCtrl+G")
                .build(app)?;
            let ungroup_item = MenuItemBuilder::with_id("menu_ungroup", "그룹 해제")
                .accelerator("CmdOrCtrl+Shift+G")
                .build(app)?;

            let align_left_item = MenuItemBuilder::with_id("menu_align_left", "왼쪽 정렬").build(app)?;
            let align_center_h_item = MenuItemBuilder::with_id("menu_align_center_h", "수평 가운데 정렬").build(app)?;
            let align_right_item = MenuItemBuilder::with_id("menu_align_right", "오른쪽 정렬").build(app)?;
            let align_top_item = MenuItemBuilder::with_id("menu_align_top", "위쪽 정렬").build(app)?;
            let align_center_v_item = MenuItemBuilder::with_id("menu_align_center_v", "수직 가운데 정렬").build(app)?;
            let align_bottom_item = MenuItemBuilder::with_id("menu_align_bottom", "아래쪽 정렬").build(app)?;

            let align_submenu = SubmenuBuilder::new(app, "정렬")
                .item(&align_left_item)
                .item(&align_center_h_item)
                .item(&align_right_item)
                .separator()
                .item(&align_top_item)
                .item(&align_center_v_item)
                .item(&align_bottom_item)
                .build()?;

            let edit_submenu = SubmenuBuilder::new(app, "편집")
                .item(&undo_item)
                .item(&redo_item)
                .separator()
                .cut()
                .copy()
                .paste()
                .item(&dup_item)
                .item(&del_item)
                .separator()
                .select_all()
                .separator()
                .item(&group_item)
                .item(&ungroup_item)
                .item(&align_submenu)
                .build()?;

            let safe_zone_item = MenuItemBuilder::with_id("menu_toggle_safezone", "안전영역 표시/숨기기")
                .build(app)?;
            let zoom_in_item = MenuItemBuilder::with_id("menu_zoom_in", "확대")
                .accelerator("CmdOrCtrl+=")
                .build(app)?;
            let zoom_out_item = MenuItemBuilder::with_id("menu_zoom_out", "축소")
                .accelerator("CmdOrCtrl+-")
                .build(app)?;
            let zoom_fit_item = MenuItemBuilder::with_id("menu_zoom_fit", "화면에 맞춤")
                .accelerator("CmdOrCtrl+0")
                .build(app)?;
            let zoom_100_item = MenuItemBuilder::with_id("menu_zoom_100", "100% 보기")
                .accelerator("CmdOrCtrl+1")
                .build(app)?;
            let preview_item = MenuItemBuilder::with_id("menu_preview", "유튜브 채널 미리보기")
                .build(app)?;
            let fullscreen_item = MenuItemBuilder::with_id("menu_fullscreen", "전체화면 보기")
                .build(app)?;

            let view_submenu = SubmenuBuilder::new(app, "보기")
                .item(&safe_zone_item)
                .separator()
                .item(&zoom_in_item)
                .item(&zoom_out_item)
                .item(&zoom_fit_item)
                .item(&zoom_100_item)
                .separator()
                .item(&preview_item)
                .item(&fullscreen_item)
                .build()?;

            let help_guide_item = MenuItemBuilder::with_id("menu_user_guide", "기본 사용방법")
                .accelerator("F1")
                .build(app)?;
            let help_shortcuts_item = MenuItemBuilder::with_id("menu_shortcuts", "단축키")
                .accelerator("CmdOrCtrl+/")
                .build(app)?;

            let help_submenu = SubmenuBuilder::new(app, "도움말")
                .item(&help_guide_item)
                .item(&help_shortcuts_item)
                .build()?;

            let menu = MenuBuilder::new(app)
                .item(&app_submenu)
                .item(&file_submenu)
                .item(&edit_submenu)
                .item(&view_submenu)
                .item(&help_submenu)
                .build()?;

            #[cfg(not(target_os = "windows"))]
            app.set_menu(menu)?;

            #[cfg(target_os = "windows")]
            {
                let _ = menu;
                if let Some(main_win) = app.get_webview_window("main") {
                    let _ = main_win.set_decorations(false);
                }
            }

            app.on_menu_event(|app_handle, event| {
                match event.id().as_ref() {
                    "menu_privacy" => {
                        let _ = app_handle.emit("menu-open-privacy", ());
                    }
                    "menu_blog" => {
                        open_external_url(BLOG_URL);
                    }
                    "menu_github" => {
                        open_external_url(GITHUB_URL);
                    }
                    "menu_sponsor" => {
                        let _ = app_handle.emit("menu-open-sponsor", ());
                    }
                    "menu_undo" => {
                        let _ = app_handle.emit("menu-undo", ());
                    }
                    "menu_redo" => {
                        let _ = app_handle.emit("menu-redo", ());
                    }
                    "menu_user_guide" => {
                        open_user_guide_window(app_handle);
                    }
                    "menu_shortcuts" => {
                        let _ = app_handle.emit("menu-open-shortcuts", ());
                    }
                    other if other.starts_with("menu_") => {
                        let _ = app_handle.emit("menu-action", other);
                    }
                    _ => {}
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            settings::load_settings,
            settings::save_settings,
            settings::add_recent_project,
            settings::refresh_recent_projects,
            settings::delete_recent_projects,
            settings::rename_recent_project,
            settings::get_platform_info,
            fonts::list_embedded_fonts,
            fonts::download_google_font,
            fonts::delete_google_font,
            project::save_project,
            project::load_project,
            project::save_autosave,
            project::load_autosave,
            project::clear_autosave,
            clipart::list_custom_clipart,
            clipart::add_custom_clipart,
            clipart::delete_custom_clipart,
            image_library::list_library_images,
            image_library::add_library_image,
            image_library::delete_library_image,
            bg_remove::check_bg_remove_backend,
            bg_remove::vision_analyze,
            bg_remove::vision_extract,
            onnx_bg::download_rmbg_model,
            onnx_bg::list_onnx_models,
            onnx_bg::delete_rmbg_model,
            export::save_exported_image,
            export::reveal_in_folder,
            export::read_file_as_data_url,
            export::convert_vector_bytes_to_data_url,
            youtube::youtube_get_status,
            youtube::youtube_get_channel_preview_data,
            youtube::youtube_save_oauth_config,
            youtube::youtube_connect_account,
            youtube::youtube_cancel_connect,
            youtube::youtube_disconnect_account,
            youtube::youtube_upload_banner,
            templates::list_custom_templates,
            templates::save_custom_template,
            templates::load_custom_template,
            templates::delete_custom_template,
            ai_image::check_muse_cli,
            ai_image::install_muse_cli,
            ai_image::login_muse_cli,
            ai_image::save_muse_cli_cookies,
            ai_image::generate_ai_image,
            open_user_guide,
            open_youtube_connect_guide,
            open_external_link,
            check_app_update,
            set_window_theme,
            exit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ArtMaru");
}
