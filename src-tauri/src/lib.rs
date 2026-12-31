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

            let undo_item = MenuItemBuilder::with_id("menu_undo", "실행 취소")
                .accelerator("CmdOrCtrl+Z")
                .build(app)?;
            let redo_item = MenuItemBuilder::with_id("menu_redo", "다시 실행")
                .accelerator("CmdOrCtrl+Shift+Z")
                .build(app)?;

            let edit_submenu = SubmenuBuilder::new(app, "편집")
                .item(&undo_item)
                .item(&redo_item)
                .separator()
                .cut()
                .copy()
                .paste()
                .select_all()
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
                .item(&edit_submenu)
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
            set_window_theme,
            exit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ArtMaru");
}
