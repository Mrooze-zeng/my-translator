use arboard::{Clipboard, ImageData};
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::borrow::Cow;
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::Duration;

const SENTINEL_PREFIX: &str = "__YIKE_SENTINEL_";

fn selection_lock() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}

fn clone_image_data(img: ImageData<'_>) -> ImageData<'static> {
    ImageData {
        width: img.width,
        height: img.height,
        bytes: Cow::Owned(img.bytes.into_owned()),
    }
}

/// 清理从网页/富文本应用复制出来的不可见字符、零宽空格与多余空白行。
/// 并保留正常的段落换行结构。
pub fn sanitize_captured_text(raw: &str) -> String {
    let stripped: String = raw
        .chars()
        .filter_map(|c| match c {
            // 移除常见网页隐藏/零宽控制字符
            '\u{200B}' | '\u{200C}' | '\u{200D}' | '\u{2060}' | '\u{FEFF}' | '\u{00AD}' => None,
            // 不间断空格转普通空格
            '\u{00A0}' => Some(' '),
            '\r' => None,
            other => Some(other),
        })
        .collect();

    let mut lines = Vec::new();
    let mut empty_run = 0usize;
    for line in stripped.split('\n') {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            empty_run += 1;
            if empty_run <= 1 && !lines.is_empty() {
                lines.push(String::new());
            }
        } else {
            empty_run = 0;
            // 压缩行内多余连续空格/制表符
            let compact = trimmed.split_whitespace().collect::<Vec<_>>().join(" ");
            lines.push(compact);
        }
    }

    lines.join("\n").trim().to_string()
}

/// 模拟复制快捷键获取当前选中文本，并完整备份/恢复原剪贴板内容（支持纯文本与截图图片）。
/// 全局加锁防止并发取词互相误读哨兵字符串或污染剪贴板。
pub fn get_selected_text() -> Result<String, String> {
    let _guard = selection_lock()
        .try_lock()
        .map_err(|_| "正在读取选区，请稍候".to_string())?;

    let mut clipboard = Clipboard::new().map_err(|e| format!("访问剪贴板失败: {e}"))?;
    let previous_text = clipboard.get_text().ok();
    let previous_image = if previous_text.is_none() {
        clipboard.get_image().ok().map(clone_image_data)
    } else {
        None
    };

    // 使用唯一哨兵判断目标应用是否真的复制出了新文本
    let sentinel = format!("{}{}", SENTINEL_PREFIX, uuid::Uuid::new_v4());
    let _ = clipboard.set_text(sentinel.clone());

    // 留一点时间让用户松开触发热键的修饰键（如 Alt）
    thread::sleep(Duration::from_millis(70));

    let mut enigo = Enigo::new(&Settings::default())
        .map_err(|e| format!("初始化键盘模拟失败: {e}"))?;

    #[cfg(target_os = "macos")]
    let modifier = Key::Meta;
    #[cfg(not(target_os = "macos"))]
    let modifier = Key::Control;

    // 先释放可能按住的 Alt/Shift 修饰键，避免组合成 Ctrl+Alt+C
    let _ = enigo.key(Key::Alt, Direction::Release);
    let _ = enigo.key(Key::Shift, Direction::Release);
    thread::sleep(Duration::from_millis(15));

    let _ = enigo.key(modifier, Direction::Press);
    let _ = enigo.key(Key::Unicode('c'), Direction::Click);
    let _ = enigo.key(modifier, Direction::Release);

    // 轮询等待目标应用写入剪贴板
    let mut captured = String::new();
    for _ in 0..12 {
        thread::sleep(Duration::from_millis(30));
        if let Ok(text) = clipboard.get_text() {
            if text != sentinel
                && !text.starts_with(SENTINEL_PREFIX)
                && !text.trim().is_empty()
            {
                captured = text;
                break;
            }
        }
    }

    // 仅在剪贴板内容确实仍是我们的哨兵或本次捕获的文本时才执行恢复，
    // 防止在并发截图时误覆盖/清空用户刚写入剪贴板的新截图。
    let current_text = clipboard.get_text().ok();
    let should_restore = match current_text.as_deref() {
        Some(cur) => {
            cur == sentinel
                || cur.starts_with(SENTINEL_PREFIX)
                || (!captured.is_empty() && cur == captured)
        }
        None => false,
    };

    if should_restore {
        if let Some(prev) = previous_text {
            // 如果上一次异常残留了哨兵，不要恢复回去
            if prev.starts_with(SENTINEL_PREFIX) {
                let _ = clipboard.clear();
            } else {
                let _ = clipboard.set_text(prev);
            }
        } else if let Some(img) = previous_image {
            let _ = clipboard.set_image(img);
        } else {
            let _ = clipboard.clear();
        }
    }

    let cleaned = sanitize_captured_text(&captured);
    if cleaned.is_empty() || cleaned.starts_with(SENTINEL_PREFIX) {
        return Err("未检测到选中文本，请先选中文字后再按快捷键".to_string());
    }

    Ok(cleaned)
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
