use arboard::Clipboard;
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::thread;
use std::time::Duration;

/// 模拟复制快捷键获取当前选中文本，并尽量恢复原剪贴板文本内容。
pub fn get_selected_text() -> Result<String, String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("访问剪贴板失败: {e}"))?;
    let previous_text = clipboard.get_text().ok();

    // 使用占位符判断是否成功复制到了新内容
    let sentinel = format!("__YIKE_SENTINEL_{}__", uuid::Uuid::new_v4());
    let _ = clipboard.set_text(sentinel.clone());

    // 留一点时间让用户松开触发热键的修饰键（如 Alt）
    thread::sleep(Duration::from_millis(80));

    let mut enigo = Enigo::new(&Settings::default())
        .map_err(|e| format!("初始化键盘模拟失败: {e}"))?;

    #[cfg(target_os = "macos")]
    let modifier = Key::Meta;
    #[cfg(not(target_os = "macos"))]
    let modifier = Key::Control;

    // 先释放可能按住的 Alt/Shift 修饰键，避免组合成 Ctrl+Alt+C
    let _ = enigo.key(Key::Alt, Direction::Release);
    let _ = enigo.key(Key::Shift, Direction::Release);
    thread::sleep(Duration::from_millis(20));

    let _ = enigo.key(modifier, Direction::Press);
    let _ = enigo.key(Key::Unicode('c'), Direction::Click);
    let _ = enigo.key(modifier, Direction::Release);

    // 轮询等待目标应用写入剪贴板
    let mut captured = String::new();
    for _ in 0..10 {
        thread::sleep(Duration::from_millis(35));
        if let Ok(text) = clipboard.get_text() {
            if text != sentinel && !text.trim().is_empty() {
                captured = text;
                break;
            }
        }
    }

    // 恢复原剪贴板文本
    if let Some(prev) = previous_text {
        let _ = clipboard.set_text(prev);
    } else {
        let _ = clipboard.clear();
    }

    if captured.trim().is_empty() {
        return Err("未检测到选中文本，请先选中文字后再按快捷键".to_string());
    }

    Ok(captured.trim().to_string())
}

/// 模拟粘贴快捷键（用于悬浮动作条的“粘贴”按钮）。
pub fn trigger_paste() -> Result<(), String> {
    let mut enigo = Enigo::new(&Settings::default())
        .map_err(|e| format!("初始化键盘模拟失败: {e}"))?;

    #[cfg(target_os = "macos")]
    let modifier = Key::Meta;
    #[cfg(not(target_os = "macos"))]
    let modifier = Key::Control;

    thread::sleep(Duration::from_millis(60));
    let _ = enigo.key(modifier, Direction::Press);
    let _ = enigo.key(Key::Unicode('v'), Direction::Click);
    let _ = enigo.key(modifier, Direction::Release);
    Ok(())
}
