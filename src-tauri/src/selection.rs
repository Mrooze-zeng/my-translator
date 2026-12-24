use arboard::{Clipboard, ImageData};
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::borrow::Cow;
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::Duration;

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

fn is_invisible_or_filler(c: char) -> bool {
    c.is_control()
        || c.is_whitespace()
        || matches!(
            c,
            '\u{00AD}'
                | '\u{034F}'
                | '\u{061C}'
                | '\u{115F}'
                | '\u{1160}'
                | '\u{17B4}'
                | '\u{17B5}'
                | '\u{180E}'
                | '\u{200B}'..='\u{200F}'
                | '\u{202A}'..='\u{202E}'
                | '\u{2060}'..='\u{206F}'
                | '\u{2800}'
                | '\u{3164}'
                | '\u{FE00}'..='\u{FE0F}'
                | '\u{FEFF}'
                | '\u{FFA0}'
                | '\u{FFFC}'
        )
}

/// 判断文本是否包含至少一个真实可见字符（排除纯空白、零宽、占位及控制字符）。
pub fn has_visible_text(s: &str) -> bool {
    s.chars().any(|c| !is_invisible_or_filler(c))
}

/// 清理从网页/富文本应用复制出来的不可见字符、零宽空格与多余空白行。
/// 并保留正常的段落换行结构。
pub fn sanitize_captured_text(raw: &str) -> String {
    let stripped: String = raw
        .chars()
        .filter_map(|c| match c {
            '\n' => Some('\n'),
            '\r' => None,
            '\u{00A0}' | '\u{2002}'..='\u{200A}' | '\u{202F}' | '\u{205F}' | '\u{3000}' => Some(' '),
            other if is_invisible_or_filler(other) && !other.is_whitespace() => None,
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
            let compact = trimmed.split_whitespace().collect::<Vec<_>>().join(" ");
            lines.push(compact);
        }
    }

    let result = lines.join("\n").trim().to_string();
    if has_visible_text(&result) {
        result
    } else {
        String::new()
    }
}

#[cfg(target_os = "windows")]
fn clipboard_seq() -> u32 {
    use windows_sys::Win32::System::DataExchange::GetClipboardSequenceNumber;
    unsafe { GetClipboardSequenceNumber() }
}

#[cfg(target_os = "macos")]
fn clipboard_seq() -> isize {
    use objc2_app_kit::NSPasteboard;
    NSPasteboard::generalPasteboard().changeCount()
}

#[cfg(target_os = "windows")]
fn is_copy_modifier_held() -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT,
    };
    unsafe {
        ((GetAsyncKeyState(VK_CONTROL as i32) as u16) & 0x8000 != 0)
            || ((GetAsyncKeyState(VK_MENU as i32) as u16) & 0x8000 != 0)
            || ((GetAsyncKeyState(VK_SHIFT as i32) as u16) & 0x8000 != 0)
            || ((GetAsyncKeyState(VK_LWIN as i32) as u16) & 0x8000 != 0)
            || ((GetAsyncKeyState(VK_RWIN as i32) as u16) & 0x8000 != 0)
    }
}

#[cfg(not(target_os = "windows"))]
fn is_copy_modifier_held() -> bool {
    false
}

/// 模拟复制快捷键获取当前选中文本。
///
/// 关键设计：**彻底不再向剪贴板写入任何占位符 / 哨兵字符串！**
/// - Windows 下通过原生 `GetClipboardSequenceNumber()` 检测目标应用是否真的写入了新内容；
/// - 若没有选中文字，全程对剪贴板零写入，Windows 剪贴板历史（Win+V）绝对不会再出现垃圾记录；
/// - 若用户在等待期间自行按下了 Ctrl+C 或剪贴板已发生变化，立即放弃模拟按键与回写恢复，
///   确保绝不干扰或覆盖系统原本的复制行为。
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

    #[cfg(any(target_os = "windows", target_os = "macos"))]
    let seq_before = clipboard_seq();

    // 留一点时间让用户松开触发热键的修饰键（如 Alt）
    thread::sleep(Duration::from_millis(65));

    // 如果用户此时正按住修饰键（例如刚划完词准备按 Ctrl+C），绝不注入按键或篡改剪贴板
    if is_copy_modifier_held() {
        return Err("检测到组合键操作，跳过自动取词".to_string());
    }

    // 如果等待期间剪贴板已被用户或系统修改（如用户刚按了 Ctrl+C 或完成截图），直接尊重最新内容
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    if clipboard_seq() != seq_before {
        return Err("剪贴板已更新，跳过自动取词".to_string());
    }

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

    // 轮询等待目标应用写入剪贴板（零哨兵写入！）
    let mut captured = String::new();
    let mut changed = false;
    let mut user_intervened = false;

    for _ in 0..12 {
        thread::sleep(Duration::from_millis(25));

        if is_copy_modifier_held() {
            user_intervened = true;
        }

        #[cfg(any(target_os = "windows", target_os = "macos"))]
        {
            if clipboard_seq() == seq_before {
                continue;
            }
            changed = true;
            if let Ok(text) = clipboard.get_text() {
                if has_visible_text(&text) {
                    captured = text;
                    break;
                }
            }
        }

        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        {
            if let Ok(text) = clipboard.get_text() {
                if !text.trim().is_empty()
                    && previous_text.as_deref() != Some(text.as_str())
                {
                    changed = true;
                    captured = text;
                    break;
                }
            }
        }
    }

    let cleaned = sanitize_captured_text(&captured);

    // 只有确实捕获到了非空文本、且期间用户未手动按下 Ctrl/Shift/Alt 时，才恢复原剪贴板内容。
    // - 若期间剪贴板变化但不是文本（例如系统截图刚写入了新图片），绝不回写覆盖；
    // - 若用户刚手动按了 Ctrl+C，同样绝不回写覆盖，确保系统复制行为完全不受影响！
    if changed && !cleaned.is_empty() && !user_intervened {
        #[cfg(any(target_os = "windows", target_os = "macos"))]
        let seq_now = clipboard_seq();
        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        let seq_now = 0;

        // 仅在剪贴板没有被其他操作再次改写的前提下恢复
        if cfg!(not(any(target_os = "windows", target_os = "macos"))) || seq_now != seq_before {
            if let Some(prev) = previous_text {
                if prev != captured {
                    let _ = clipboard.set_text(prev);
                }
            } else if let Some(img) = previous_image {
                let _ = clipboard.set_image(img);
            }
        }
    }

    if cleaned.is_empty() {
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
