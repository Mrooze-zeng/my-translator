use arboard::{Clipboard, ImageData};
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::borrow::Cow;
use std::thread;
use std::time::Duration;

fn clone_image_data(img: ImageData<'_>) -> ImageData<'static> {
    ImageData {
        width: img.width,
        height: img.height,
        bytes: Cow::Owned(img.bytes.into_owned()),
    }
}

/// 模拟复制快捷键获取当前选中文本，并安全保护/恢复原剪贴板内容（含截图图片）。
///
/// - `allow_touch_non_text`: 为 `false`（静默自动划词）时，若剪贴板当前包含非文本内容
///   （例如用户刚截取的图片、文件列表等），则直接放弃，绝不写入占位符或清空剪贴板。
pub fn get_selected_text(allow_touch_non_text: bool) -> Result<String, String> {
    let mut clipboard = Clipboard::new().map_err(|e| format!("访问剪贴板失败: {e}"))?;
    let previous_text = clipboard.get_text().ok();
    let previous_image = if previous_text.is_none() {
        clipboard.get_image().ok().map(clone_image_data)
    } else {
        None
    };

    // 静默自动划词模式下，如果剪贴板当前是图片/截图或未知非文本格式（如文件），绝不触碰剪贴板
    if !allow_touch_non_text && previous_text.is_none() {
        return Err("剪贴板包含非文本内容，跳过自动划词以保护剪贴板".to_string());
    }

    // 只有原剪贴板确实是文本或明确允许触碰非文本时，才写入哨兵判断复制是否成功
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

    // 仅在剪贴板内容确实仍是我们的哨兵或本次捕获的文本时才执行恢复，
    // 防止在并发截图时误覆盖/清空用户刚写入剪贴板的新内容。
    let current_text = clipboard.get_text().ok();
    let should_restore = match current_text.as_deref() {
        Some(cur) => cur == sentinel || (!captured.is_empty() && cur == captured),
        None => false,
    };

    if should_restore {
        if let Some(prev) = previous_text {
            let _ = clipboard.set_text(prev);
        } else if let Some(img) = previous_image {
            let _ = clipboard.set_image(img);
        } else {
            let _ = clipboard.clear();
        }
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
