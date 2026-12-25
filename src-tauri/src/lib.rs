mod clipboard_history;
mod config;
mod history;
mod mouse_watch;
mod offline_ocr;
mod screenshot;
mod selection;
mod translator;

use arboard::Clipboard;
use clipboard_history::{
    clear_clipboard_history, delete_clipboard_item, get_item_image_data_url,
    load_clipboard_history, restore_item_to_clipboard, start_clipboard_watcher,
    ClipboardHistoryItem, ClipboardWatchState,
};
use config::{load_config, save_config, AppConfig};
use history::{append_history, clear_history, delete_history_item, load_history, HistoryItem};
use mouse_watch::{start_mouse_watcher, MouseWatchState};
use screenshot::{
    capture_primary_screen, clear_capture, copy_base64_png_to_clipboard, crop_captured_base64,
    save_base64_png_to_dir, ScreenshotState,
};
use selection::{get_selected_text, has_visible_text, trigger_paste};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, State, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use translator::{ocr_and_translate_image, translate_text, TranslationResult};

/// 缓存最近一次划词捕获的文本，供动作条「翻译 / 复制」按钮直接消费。
#[derive(Default)]
struct SelectionState {
    text: Mutex<String>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct PopupPayload {
    mode: String, // "selection" | "screenshot"
    source_text: String,
    translated_text: String,
    detected_lang: String,
    target_lang: String,
    engine: String,
    loading: bool,
    error: Option<String>,
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn monitor_at_cursor(
    app: &AppHandle,
    win: &tauri::WebviewWindow,
    pos: PhysicalPosition<f64>,
) -> Option<tauri::Monitor> {
    if let Ok(Some(mon)) = app.monitor_from_point(pos.x, pos.y) {
        return Some(mon);
    }
    if let Ok(monitors) = app.available_monitors() {
        for mon in monitors {
            let mp = mon.position();
            let ms = mon.size();
            let x1 = mp.x as f64;
            let y1 = mp.y as f64;
            let x2 = x1 + ms.width as f64;
            let y2 = y1 + ms.height as f64;
            if pos.x >= x1 && pos.x < x2 && pos.y >= y1 && pos.y < y2 {
                return Some(mon);
            }
        }
    }
    win.current_monitor().ok().flatten()
}

fn show_popup_near_cursor(app: &AppHandle) {
    if let Some(popup) = app.get_webview_window("popup") {
        if let Ok(pos) = app.cursor_position() {
            let mut x = pos.x + 14.0;
            let mut y = pos.y + 14.0;

            if let Some(monitor) = monitor_at_cursor(app, &popup, pos) {
                let mon_pos = monitor.position();
                let mon_size = monitor.size();
                let popup_w = 440.0 * monitor.scale_factor();
                let popup_h = 340.0 * monitor.scale_factor();

                let max_x = mon_pos.x as f64 + mon_size.width as f64 - popup_w - 16.0;
                let max_y = mon_pos.y as f64 + mon_size.height as f64 - popup_h - 48.0;

                if x > max_x {
                    x = (pos.x - popup_w - 14.0).max(mon_pos.x as f64 + 12.0);
                }
                if y > max_y {
                    y = (pos.y - popup_h - 14.0).max(mon_pos.y as f64 + 12.0);
                }
            }

            let _ = popup.set_position(PhysicalPosition::new(x as i32, y as i32));
        }
        let _ = popup.show();
        let _ = popup.set_focus();
    }
}

fn show_toolbar_near_cursor(app: &AppHandle) {
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        if let Ok(pos) = app.cursor_position() {
            let (x, y) = if let Some(monitor) = monitor_at_cursor(app, &toolbar, pos) {
                let scale = monitor.scale_factor();
                let mon_pos = monitor.position();
                let mon_size = monitor.size();
                let bar_w = 116.0 * scale;
                let bar_h = 42.0 * scale;

                // 水平居中于光标，垂直优先显示在光标上方
                let mut x = pos.x - bar_w / 2.0;
                let mut y = pos.y - bar_h - 8.0 * scale;

                let min_x = mon_pos.x as f64 + 8.0;
                let max_x = mon_pos.x as f64 + mon_size.width as f64 - bar_w - 8.0;
                let min_y = mon_pos.y as f64 + 8.0;

                x = x.clamp(min_x, max_x);
                if y < min_y {
                    y = pos.y + 12.0 * scale;
                }
                (x, y)
            } else {
                (pos.x - 58.0, pos.y - 50.0)
            };

            let _ = toolbar.set_position(PhysicalPosition::new(x as i32, y as i32));
            mouse_watch::capture_toolbar_anchor(x as i32, y as i32);
        }
        // 不调用 set_focus()，避免抢走浏览器/编辑器输入框的焦点导致无法打字、删除或粘贴
        let _ = toolbar.show();
    }
}

fn translate_text_into_popup(app: AppHandle, selected: String) {
    tauri::async_runtime::spawn(async move {
        let cfg = load_config(&app);
        show_popup_near_cursor(&app);

        let _ = app.emit(
            "popup-update",
            PopupPayload {
                mode: "selection".into(),
                source_text: selected.clone(),
                translated_text: String::new(),
                detected_lang: cfg.source_lang.clone(),
                target_lang: cfg.target_lang.clone(),
                engine: cfg.text_engine.clone(),
                loading: true,
                error: None,
            },
        );

        match translate_text(&cfg, &selected, &cfg.source_lang, &cfg.target_lang, None).await {
            Ok(res) => {
                if cfg.auto_copy_result {
                    if let Ok(mut cb) = Clipboard::new() {
                        let _ = cb.set_text(res.translated_text.clone());
                    }
                }
                let _ = append_history(
                    &app,
                    res.source_text.clone(),
                    res.translated_text.clone(),
                    res.detected_lang.clone(),
                    res.target_lang.clone(),
                    res.engine.clone(),
                    "selection",
                );
                let _ = app.emit("history-updated", ());
                let _ = app.emit(
                    "popup-update",
                    PopupPayload {
                        mode: "selection".into(),
                        source_text: res.source_text,
                        translated_text: res.translated_text,
                        detected_lang: res.detected_lang,
                        target_lang: res.target_lang,
                        engine: res.engine,
                        loading: false,
                        error: None,
                    },
                );
            }
            Err(err) => {
                let _ = app.emit(
                    "popup-update",
                    PopupPayload {
                        mode: "selection".into(),
                        source_text: selected,
                        translated_text: String::new(),
                        detected_lang: cfg.source_lang,
                        target_lang: cfg.target_lang,
                        engine: cfg.text_engine,
                        loading: false,
                        error: Some(err),
                    },
                );
            }
        }
    });
}

fn trigger_selection_translate(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let selected = match tokio::task::spawn_blocking(get_selected_text).await {
            Ok(Ok(text)) => text,
            Ok(Err(err)) => {
                show_popup_near_cursor(&app);
                let _ = app.emit(
                    "popup-update",
                    PopupPayload {
                        mode: "selection".into(),
                        source_text: String::new(),
                        translated_text: String::new(),
                        detected_lang: "auto".into(),
                        target_lang: load_config(&app).target_lang,
                        engine: "google".into(),
                        loading: false,
                        error: Some(err),
                    },
                );
                return;
            }
            Err(e) => {
                log::error!("划词任务异常: {e}");
                return;
            }
        };

        let cfg = load_config(&app);
        if cfg.selection_mode == "toolbar" {
            let state = app.state::<SelectionState>();
            if let Ok(mut guard) = state.text.lock() {
                *guard = selected;
            }
            if let Some(popup) = app.get_webview_window("popup") {
                let _ = popup.hide();
            }
            show_toolbar_near_cursor(&app);
        } else {
            translate_text_into_popup(app, selected);
        }
    });
}

fn trigger_selection_silent(app: AppHandle) {
    static PERMISSION_NOTICE_SHOWN: AtomicBool = AtomicBool::new(false);
    tauri::async_runtime::spawn(async move {
        // 如果悬浮动作条当前正显示，跳过新的静默取词，避免覆盖已选中的文本
        if let Some(toolbar) = app.get_webview_window("toolbar") {
            if toolbar.is_visible().unwrap_or(false) {
                return;
            }
        }
        // 给浏览器/编辑器留一点时间完成选区状态更新
        tokio::time::sleep(std::time::Duration::from_millis(70)).await;
        let selected = match tokio::task::spawn_blocking(get_selected_text).await {
            Ok(Ok(text)) => {
                PERMISSION_NOTICE_SHOWN.store(false, Ordering::Relaxed);
                text
            }
            Ok(Err(err)) if err == selection::MAC_ACCESSIBILITY_PERMISSION_ERROR => {
                if !PERMISSION_NOTICE_SHOWN.swap(true, Ordering::Relaxed) {
                    show_popup_near_cursor(&app);
                    let _ = app.emit("popup-update", PopupPayload {
                        mode: "selection".into(),
                        source_text: String::new(),
                        translated_text: String::new(),
                        detected_lang: "auto".into(),
                        target_lang: load_config(&app).target_lang,
                        engine: "google".into(),
                        loading: false,
                        error: Some(err),
                    });
                }
                return;
            }
            _ => return,
        };
        if !has_visible_text(&selected) {
            return;
        }
        let cfg = load_config(&app);
        if cfg.selection_mode == "toolbar" {
            let state = app.state::<SelectionState>();
            if let Ok(mut guard) = state.text.lock() {
                *guard = selected;
            }
            if let Some(popup) = app.get_webview_window("popup") {
                if popup.is_visible().unwrap_or(false) {
                    return;
                }
            }
            show_toolbar_near_cursor(&app);
        } else {
            translate_text_into_popup(app, selected);
        }
    });
}

fn trigger_screenshot(app: AppHandle) {
    let state = app.state::<ScreenshotState>();
    // 先隐藏悬浮窗，避免遮挡截图
    if let Some(popup) = app.get_webview_window("popup") {
        let _ = popup.hide();
    }

    match capture_primary_screen(&state) {
        Ok(captured) => {
            if let Some(win) = app.get_webview_window("screenshot") {
                let _ = win.set_decorations(false);
                let _ = win.set_always_on_top(true);
                if let Ok(Some(monitor)) = win.primary_monitor().or_else(|_| win.current_monitor()) {
                    let _ = win.set_position(*monitor.position());
                    let _ = win.set_size(*monitor.size());
                }
                let _ = win.show();
                let _ = win.set_focus();
                let _ = win.emit("screenshot-captured", captured);
            }
        }
        Err(err) => {
            show_popup_near_cursor(&app);
            let _ = app.emit(
                "popup-update",
                PopupPayload {
                    mode: "screenshot".into(),
                    source_text: String::new(),
                    translated_text: String::new(),
                    detected_lang: "auto".into(),
                    target_lang: load_config(&app).target_lang,
                    engine: "vision".into(),
                    loading: false,
                    error: Some(err),
                },
            );
        }
    }
}

fn register_shortcuts(app: &AppHandle, cfg: &AppConfig) -> Result<(), String> {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    if !cfg.selection_shortcut.trim().is_empty() {
        let sc: Shortcut = cfg
            .selection_shortcut
            .parse()
            .map_err(|e| format!("划词快捷键格式无效 ({}): {e}", cfg.selection_shortcut))?;
        let app_clone = app.clone();
        gs.on_shortcut(sc, move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                trigger_selection_translate(app_clone.clone());
            }
        })
        .map_err(|e| format!("注册划词快捷键失败: {e}"))?;
    }

fn toggle_clipboard_popup(app: AppHandle) {
    let Some(win) = app.get_webview_window("clipboard_popup") else {
        return;
    };
    if win.is_visible().unwrap_or(false) {
        let _ = win.hide();
        return;
    }

    if let Ok(pos) = app.cursor_position() {
        let (x, y) = if let Some(monitor) = monitor_at_cursor(&app, &win, pos) {
            let scale = monitor.scale_factor();
            let mon_pos = monitor.position();
            let mon_size = monitor.size();
            let w = 360.0 * scale;
            let h = 440.0 * scale;
            let min_x = mon_pos.x as f64 + 10.0;
            let max_x = (mon_pos.x as f64 + mon_size.width as f64 - w - 10.0).max(min_x);
            let min_y = mon_pos.y as f64 + 10.0;
            let max_y = (mon_pos.y as f64 + mon_size.height as f64 - h - 48.0).max(min_y);
            ((pos.x - w / 2.0).clamp(min_x, max_x), (pos.y + 12.0).clamp(min_y, max_y))
        } else {
            (pos.x, pos.y)
        };
        let _ = win.set_position(PhysicalPosition::new(x as i32, y as i32));
    }

    let items = load_clipboard_history(&app);
    let _ = app.emit("clipboard-history-updated", &items);
    let _ = win.show();
    let _ = win.set_focus();
}

    if !cfg.screenshot_shortcut.trim().is_empty() {
        let sc: Shortcut = cfg
            .screenshot_shortcut
            .parse()
            .map_err(|e| format!("截图快捷键格式无效 ({}): {e}", cfg.screenshot_shortcut))?;
        let app_clone = app.clone();
        gs.on_shortcut(sc, move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                trigger_screenshot(app_clone.clone());
            }
        })
        .map_err(|e| format!("注册截图快捷键失败: {e}"))?;
    }

    if !cfg.clipboard_shortcut.trim().is_empty() {
        let sc: Shortcut = cfg
            .clipboard_shortcut
            .parse()
            .map_err(|e| format!("剪贴板快捷键格式无效 ({}): {e}", cfg.clipboard_shortcut))?;
        let app_clone = app.clone();
        gs.on_shortcut(sc, move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                toggle_clipboard_popup(app_clone.clone());
            }
        })
        .map_err(|e| format!("注册剪贴板快捷键失败: {e}"))?;
    }

    Ok(())
}

fn format_shortcut_for_menu(shortcut: &str) -> String {
    #[cfg(target_os = "macos")]
    {
        let mut modifiers = Vec::new();
        let mut key = String::new();
        for part in shortcut.split('+').map(str::trim).filter(|part| !part.is_empty()) {
            match part.to_ascii_lowercase().as_str() {
                "ctrl" | "control" => modifiers.push("⌃"),
                "alt" | "option" => modifiers.push("⌥"),
                "shift" => modifiers.push("⇧"),
                "super" | "meta" | "cmd" | "command" => modifiers.push("⌘"),
                _ => key = part.to_string(),
            }
        }
        modifiers.sort_by_key(|symbol| match *symbol {
            "⌃" => 0,
            "⌥" => 1,
            "⇧" => 2,
            "⌘" => 3,
            _ => 4,
        });
        return modifiers
            .into_iter()
            .chain((!key.is_empty()).then_some(key.as_str()))
            .collect::<Vec<_>>()
            .join(" + ");
    }
    #[cfg(not(target_os = "macos"))]
    {
        shortcut.to_string()
    }
}

// ---------------- Tauri Commands ----------------

#[tauri::command]
fn get_config(app: AppHandle) -> AppConfig {
    // 以 config.json 中用户保存的偏好为准，避免更新重装后注册表瞬时重置导致界面误显示为未选中
    load_config(&app)
}

#[tauri::command]
fn update_config(
    app: AppHandle,
    watch: State<'_, MouseWatchState>,
    clip_watch: State<'_, ClipboardWatchState>,
    config: AppConfig,
) -> Result<AppConfig, String> {
    register_shortcuts(&app, &config)?;
    watch.set_enabled(config.auto_selection_toolbar);
    clip_watch.set_enabled(config.enable_clipboard_history);

    let autolaunch = app.autolaunch();
    if config.autostart {
        autolaunch
            .enable()
            .map_err(|e| format!("开启开机启动失败: {e}"))?;
    } else {
        let _ = autolaunch.disable();
    }

    save_config(&app, &config)?;
    let _ = app.emit("config-updated", config.clone());
    Ok(config)
}

#[tauri::command]
async fn translate_cmd(
    app: AppHandle,
    text: String,
    source_lang: String,
    target_lang: String,
    engine: Option<String>,
    mode: Option<String>,
) -> Result<TranslationResult, String> {
    let cfg = load_config(&app);
    let res = translate_text(&cfg, &text, &source_lang, &target_lang, engine.as_deref()).await?;
    let record_mode = mode.unwrap_or_else(|| "manual".to_string());
    let _ = append_history(
        &app,
        res.source_text.clone(),
        res.translated_text.clone(),
        res.detected_lang.clone(),
        res.target_lang.clone(),
        res.engine.clone(),
        &record_mode,
    );
    let _ = app.emit("history-updated", ());
    Ok(res)
}

#[tauri::command]
fn get_history(app: AppHandle) -> Vec<HistoryItem> {
    load_history(&app)
}

#[tauri::command]
fn remove_history_item(app: AppHandle, id: String) -> Result<Vec<HistoryItem>, String> {
    delete_history_item(&app, &id)
}

#[tauri::command]
fn clear_all_history(app: AppHandle) -> Result<(), String> {
    clear_history(&app)
}

#[tauri::command]
fn get_clipboard_history_cmd(app: AppHandle) -> Vec<ClipboardHistoryItem> {
    load_clipboard_history(&app)
}

#[tauri::command]
fn get_clipboard_item_image_cmd(app: AppHandle, id: String) -> Result<String, String> {
    get_item_image_data_url(&app, &id)
}

#[tauri::command]
fn restore_clipboard_item_cmd(app: AppHandle, id: String) -> Result<(), String> {
    restore_item_to_clipboard(&app, &id)
}

#[tauri::command]
fn remove_clipboard_item_cmd(
    app: AppHandle,
    id: String,
) -> Result<Vec<ClipboardHistoryItem>, String> {
    delete_clipboard_item(&app, &id)
}

#[tauri::command]
fn clear_all_clipboard_history_cmd(app: AppHandle) -> Result<(), String> {
    clear_clipboard_history(&app)
}

#[tauri::command]
fn set_clipboard_watch_enabled_cmd(
    app: AppHandle,
    clip_watch: State<'_, ClipboardWatchState>,
    enabled: bool,
) -> Result<AppConfig, String> {
    clip_watch.set_enabled(enabled);
    let mut cfg = load_config(&app);
    cfg.enable_clipboard_history = enabled;
    save_config(&app, &cfg)?;
    let _ = app.emit("config-updated", cfg.clone());
    Ok(cfg)
}

#[tauri::command]
fn suspend_shortcuts_cmd(app: AppHandle) {
    let _ = app.global_shortcut().unregister_all();
}

#[tauri::command]
fn resume_shortcuts_cmd(app: AppHandle) {
    let cfg = load_config(&app);
    if let Err(err) = register_shortcuts(&app, &cfg) {
        log::warn!("恢复全局快捷键失败: {err}");
    }
}

#[tauri::command]
fn hide_clipboard_popup_cmd(app: AppHandle) {
    if let Some(win) = app.get_webview_window("clipboard_popup") {
        let _ = win.hide();
    }
}

#[tauri::command]
fn paste_clipboard_item_cmd(app: AppHandle, id: String) -> Result<(), String> {
    restore_item_to_clipboard(&app, &id)?;
    if let Some(win) = app.get_webview_window("clipboard_popup") {
        let _ = win.hide();
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(80)).await;
        let _ = tokio::task::spawn_blocking(trigger_paste).await;
    });
    Ok(())
}

#[tauri::command]
fn start_screenshot_cmd(app: AppHandle) -> Result<(), String> {
    trigger_screenshot(app);
    Ok(())
}

#[tauri::command]
fn cancel_screenshot_cmd(app: AppHandle, state: State<'_, ScreenshotState>) {
    clear_capture(&state);
    if let Some(win) = app.get_webview_window("screenshot") {
        let _ = win.hide();
    }
}

async fn run_screenshot_ocr_and_popup(app: AppHandle, base64_img: String) {
    let cfg = load_config(&app);
    let use_offline = cfg.ocr_engine != "vision";
    let engine_label = if use_offline {
        format!("offline-ocr+{}", cfg.text_engine)
    } else {
        format!("vision:{}", cfg.ocr_model)
    };

    show_popup_near_cursor(&app);
    let _ = app.emit(
        "popup-update",
        PopupPayload {
            mode: "screenshot".into(),
            source_text: if use_offline {
                "正在本地离线识别截图文字…".into()
            } else {
                "正在识别截图文字…".into()
            },
            translated_text: String::new(),
            detected_lang: "auto".into(),
            target_lang: cfg.target_lang.clone(),
            engine: engine_label.clone(),
            loading: true,
            error: None,
        },
    );

    let ocr_result: Result<TranslationResult, String> = if use_offline {
        let img_clone = base64_img.clone();
        let preferred_lang = if cfg.ocr_lang != "auto" && !cfg.ocr_lang.trim().is_empty() {
            cfg.ocr_lang.clone()
        } else {
            cfg.source_lang.clone()
        };
        match tokio::task::spawn_blocking(move || {
            offline_ocr::recognize_image_offline(&img_clone, &preferred_lang)
        })
        .await
        {
            Ok(Ok(recognized_text)) => {
                translate_text(&cfg, &recognized_text, "auto", &cfg.target_lang, None)
                    .await
                    .map(|mut res| {
                        res.engine = format!("offline-ocr+{}", res.engine);
                        res
                    })
            }
            Ok(Err(err)) => Err(err),
            Err(e) => Err(format!("离线 OCR 任务异常: {e}")),
        }
    } else {
        ocr_and_translate_image(&cfg, &base64_img, &cfg.target_lang).await
    };

    match ocr_result {
        Ok(res) => {
            if cfg.auto_copy_result {
                if let Ok(mut cb) = Clipboard::new() {
                    let _ = cb.set_text(res.translated_text.clone());
                }
            }
            let _ = append_history(
                &app,
                res.source_text.clone(),
                res.translated_text.clone(),
                res.detected_lang.clone(),
                res.target_lang.clone(),
                res.engine.clone(),
                "screenshot",
            );
            let _ = app.emit("history-updated", ());
            let _ = app.emit(
                "popup-update",
                PopupPayload {
                    mode: "screenshot".into(),
                    source_text: res.source_text,
                    translated_text: res.translated_text,
                    detected_lang: res.detected_lang,
                    target_lang: res.target_lang,
                    engine: res.engine,
                    loading: false,
                    error: None,
                },
            );
        }
        Err(err) => {
            let _ = app.emit(
                "popup-update",
                PopupPayload {
                    mode: "screenshot".into(),
                    source_text: String::new(),
                    translated_text: String::new(),
                    detected_lang: "auto".into(),
                    target_lang: cfg.target_lang,
                    engine: engine_label,
                    loading: false,
                    error: Some(err),
                },
            );
        }
    }
}

#[tauri::command]
async fn submit_screenshot_region(
    app: AppHandle,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<(), String> {
    let state = app.state::<ScreenshotState>();
    let base64_img = crop_captured_base64(&state, x, y, width, height)?;
    clear_capture(&state);

    if let Some(win) = app.get_webview_window("screenshot") {
        let _ = win.hide();
    }

    run_screenshot_ocr_and_popup(app, base64_img).await;
    Ok(())
}

#[tauri::command]
async fn submit_screenshot_image_cmd(
    app: AppHandle,
    image_base64: String,
) -> Result<(), String> {
    let state = app.state::<ScreenshotState>();
    clear_capture(&state);

    if let Some(win) = app.get_webview_window("screenshot") {
        let _ = win.hide();
    }

    let clean_base64 = image_base64
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(&image_base64)
        .to_string();

    run_screenshot_ocr_and_popup(app, clean_base64).await;
    Ok(())
}

#[tauri::command]
fn copy_edited_screenshot_cmd(
    app: AppHandle,
    image_base64: String,
) -> Result<(), String> {
    let state = app.state::<ScreenshotState>();
    copy_base64_png_to_clipboard(&image_base64)?;
    clear_capture(&state);
    if let Some(win) = app.get_webview_window("screenshot") {
        let _ = win.hide();
    }
    Ok(())
}

#[tauri::command]
fn save_edited_screenshot_cmd(
    app: AppHandle,
    image_base64: String,
) -> Result<String, String> {
    let state = app.state::<ScreenshotState>();
    let saved_path = save_base64_png_to_dir(&app, &image_base64)?;
    clear_capture(&state);
    if let Some(win) = app.get_webview_window("screenshot") {
        let _ = win.hide();
    }
    Ok(saved_path)
}

#[tauri::command]
fn hide_toolbar_cmd(app: AppHandle) {
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        let _ = toolbar.hide();
    }
}

#[tauri::command]
fn toolbar_translate_cmd(app: AppHandle, state: State<'_, SelectionState>) {
    let text = state
        .text
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        let _ = toolbar.hide();
    }
    if !text.trim().is_empty() {
        translate_text_into_popup(app, text);
    }
}

#[tauri::command]
fn toolbar_copy_cmd(state: State<'_, SelectionState>) -> Result<(), String> {
    let text = state
        .text
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "划词缓存锁异常".to_string())?;
    let cleaned = selection::sanitize_captured_text(&text);
    if cleaned.is_empty() {
        return Err("没有可复制的文本".to_string());
    }
    let mut clipboard = Clipboard::new().map_err(|e| format!("访问剪贴板失败: {e}"))?;
    // 使用纯文本写入，避免携带网页 HTML 富文本标签与隐藏样式
    clipboard
        .set_text(cleaned)
        .map_err(|e| format!("写入剪贴板失败: {e}"))?;
    Ok(())
}

#[tauri::command]
fn toolbar_paste_cmd(app: AppHandle) -> Result<(), String> {
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        let _ = toolbar.hide();
    }
    trigger_paste()
}

#[tauri::command]
fn open_settings_cmd(app: AppHandle) {
    show_main_window(&app);
    let _ = app.emit("open-settings", ());
}

#[tauri::command]
fn hide_popup_cmd(app: AppHandle) {
    if let Some(popup) = app.get_webview_window("popup") {
        let _ = popup.hide();
    }
}

#[tauri::command]
async fn get_ocr_languages_cmd() -> Vec<offline_ocr::OcrLanguage> {
    tokio::task::spawn_blocking(offline_ocr::list_installed_ocr_languages)
        .await
        .unwrap_or_default()
}

#[tauri::command]
fn open_windows_lang_settings_cmd() {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        // 直接调用 Shell URL 处理程序打开系统语言设置，避免拉起 cmd.exe
        let _ = std::process::Command::new("rundll32.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(["url.dll,FileProtocolHandler", "ms-settings:regionlanguage"])
            .spawn();
    }

    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open")
            .arg("x-apple.systempreferences:com.apple.Localization-Settings.extension")
            .spawn();
    }
}

#[tauri::command]
fn open_macos_permission_settings_cmd(permission: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let pane = match permission.as_str() {
            "screen_capture" => "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
            "accessibility" => "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility",
            _ => return Err("未知的 macOS 权限类型".to_string()),
        };
        std::process::Command::new("open")
            .arg(pane)
            .spawn()
            .map_err(|e| format!("打开系统设置失败: {e}"))?;
        Ok(())
    }

    #[cfg(not(target_os = "macos"))]
    {
        let _ = permission;
        Err("此入口仅适用于 macOS".to_string())
    }
}

#[tauri::command]
fn open_external_url_cmd(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if (!trimmed.starts_with("https://") && !trimmed.starts_with("http://"))
        || trimmed.chars().any(|c| c.is_control() || c.is_whitespace() || c == '"')
    {
        return Err("仅允许打开安全的 http/https 链接".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        // 直接调用 Shell URL 处理程序，彻底避免经过 cmd.exe 解析元字符
        std::process::Command::new("rundll32.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .map_err(|e| format!("打开链接失败: {e}"))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("打开链接失败: {e}"))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("打开链接失败: {e}"))?;
    }

    Ok(())
}

#[tauri::command]
fn trigger_selection_from_ui(app: AppHandle) {
    trigger_selection_translate(app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::init();

    tauri::Builder::default()
        .manage(ScreenshotState::default())
        .manage(SelectionState::default())
        .manage(MouseWatchState::default())
        .manage(ClipboardWatchState::default())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let cfg = load_config(&handle);

            if let Err(err) = register_shortcuts(&handle, &cfg) {
                log::warn!("初始化全局快捷键失败: {err}");
            }

            // 更新或重装后自动校验并恢复开机启动注册表项（保证用户偏好不丢失）
            let autolaunch = app.autolaunch();
            if cfg.autostart {
                if !autolaunch.is_enabled().unwrap_or(false) {
                    if let Err(err) = autolaunch.enable() {
                        log::warn!("恢复开机启动失败: {err}");
                    }
                }
            }

            let watch_state = app.state::<MouseWatchState>();
            watch_state.set_enabled(cfg.auto_selection_toolbar);
            start_mouse_watcher(handle.clone(), watch_state.enabled.clone(), trigger_selection_silent);

            let clip_watch_state = app.state::<ClipboardWatchState>();
            clip_watch_state.set_enabled(cfg.enable_clipboard_history);
            start_clipboard_watcher(
                handle.clone(),
                clip_watch_state.enabled.clone(),
            );

            // 构建系统托盘
            let show_item = MenuItem::with_id(app, "show", "打开主界面", true, None::<&str>)?;
            let select_item = MenuItem::with_id(
                app,
                "selection",
                format!("划词翻译 ({})", format_shortcut_for_menu(&cfg.selection_shortcut)),
                true,
                None::<&str>,
            )?;
            let shot_item = MenuItem::with_id(
                app,
                "screenshot",
                format!("截图翻译 ({})", format_shortcut_for_menu(&cfg.screenshot_shortcut)),
                true,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&show_item, &select_item, &shot_item, &sep, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("轻译 · Light Translator")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main_window(app),
                    "selection" => trigger_selection_translate(app.clone()),
                    "screenshot" => trigger_screenshot(app.clone()),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _ = tray_builder.build(app)?;

            // 启动时确保辅助窗口全部隐藏，避免 macOS 下误弹出截图或悬浮窗口
            for label in ["screenshot", "popup", "toolbar", "clipboard_popup"] {
                if let Some(w) = app.get_webview_window(label) {
                    let _ = w.hide();
                }
            }
            show_main_window(&handle);

            // 关闭主窗口时隐藏到托盘，保持后台快捷键可用（同时确保录键中断后快捷键已恢复）
            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                let app_for_close = handle.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let cfg = load_config(&app_for_close);
                        let _ = register_shortcuts(&app_for_close, &cfg);
                        let _ = win_clone.hide();
                    }
                });
            }

            // 剪贴板浮窗失去聚焦时自动隐藏（世代计数防快速开关竞态 + 延迟二次确认避免误关）
            if let Some(clip_win) = app.get_webview_window("clipboard_popup") {
                use std::sync::atomic::{AtomicU64, Ordering};
                use std::sync::Arc;
                let clip_clone = clip_win.clone();
                let focus_epoch = Arc::new(AtomicU64::new(0));
                clip_win.on_window_event(move |event| match event {
                    WindowEvent::Focused(true) => {
                        focus_epoch.fetch_add(1, Ordering::Relaxed);
                    }
                    WindowEvent::Focused(false) => {
                        let epoch = focus_epoch.fetch_add(1, Ordering::Relaxed) + 1;
                        let w = clip_clone.clone();
                        let counter = Arc::clone(&focus_epoch);
                        tauri::async_runtime::spawn(async move {
                            tokio::time::sleep(std::time::Duration::from_millis(150)).await;
                            if counter.load(Ordering::Relaxed) == epoch
                                && w.is_visible().unwrap_or(false)
                                && !w.is_focused().unwrap_or(false)
                            {
                                let _ = w.hide();
                            }
                        });
                    }
                    _ => {}
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_config,
            update_config,
            translate_cmd,
            get_history,
            remove_history_item,
            clear_all_history,
            get_clipboard_history_cmd,
            get_clipboard_item_image_cmd,
            restore_clipboard_item_cmd,
            remove_clipboard_item_cmd,
            clear_all_clipboard_history_cmd,
            set_clipboard_watch_enabled_cmd,
            hide_clipboard_popup_cmd,
            paste_clipboard_item_cmd,
            suspend_shortcuts_cmd,
            resume_shortcuts_cmd,
            start_screenshot_cmd,
            cancel_screenshot_cmd,
            submit_screenshot_region,
            submit_screenshot_image_cmd,
            copy_edited_screenshot_cmd,
            save_edited_screenshot_cmd,
            hide_toolbar_cmd,
            toolbar_translate_cmd,
            toolbar_copy_cmd,
            toolbar_paste_cmd,
            open_settings_cmd,
            hide_popup_cmd,
            get_ocr_languages_cmd,
            open_windows_lang_settings_cmd,
            open_macos_permission_settings_cmd,
            open_external_url_cmd,
            trigger_selection_from_ui,
        ])
        .build(tauri::generate_context!())
        .expect("启动 Tauri 应用失败")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                show_main_window(app);
            }

            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}
