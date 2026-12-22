use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::AppHandle;

/// 全局划词自动监听控制器。
pub struct MouseWatchState {
    pub enabled: Arc<AtomicBool>,
}

impl Default for MouseWatchState {
    fn default() -> Self {
        Self {
            enabled: Arc::new(AtomicBool::new(true)),
        }
    }
}

impl MouseWatchState {
    pub fn set_enabled(&self, val: bool) {
        self.enabled.store(val, Ordering::Relaxed);
    }
}

#[cfg(target_os = "windows")]
pub fn start_mouse_watcher<F>(app: AppHandle, enabled: Arc<AtomicBool>, on_select: F)
where
    F: Fn(AppHandle) + Send + Sync + 'static,
{
    use std::thread;
    use std::time::{Duration, Instant};
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LBUTTON, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowThreadProcessId,
    };

    let current_pid = std::process::id();

    thread::spawn(move || {
        let mut was_down = false;
        let mut down_pos = (0i32, 0i32);
        let mut down_time = Instant::now();
        let mut last_click_up: Option<Instant> = None;
        let mut last_click_pos = (0i32, 0i32);

        loop {
            thread::sleep(Duration::from_millis(25));

            if !enabled.load(Ordering::Relaxed) {
                was_down = false;
                continue;
            }

            let is_down = unsafe { (GetAsyncKeyState(VK_LBUTTON as i32) as u16) & 0x8000 != 0 };

            let mut pt = POINT { x: 0, y: 0 };
            let got_pos = unsafe { GetCursorPos(&mut pt) != 0 };
            if !got_pos {
                continue;
            }

            if is_down && !was_down {
                down_pos = (pt.x, pt.y);
                down_time = Instant::now();
            } else if !is_down && was_down {
                let dx = (pt.x - down_pos.0) as f64;
                let dy = (pt.y - down_pos.1) as f64;
                let drag_dist = (dx * dx + dy * dy).sqrt();
                let elapsed = down_time.elapsed();

                // 忽略我们自己应用窗口内的点击/拖拽
                let fg_hwnd = unsafe { GetForegroundWindow() };
                let mut fg_pid = 0u32;
                if !fg_hwnd.is_null() {
                    unsafe {
                        GetWindowThreadProcessId(fg_hwnd, &mut fg_pid);
                    }
                }
                if fg_pid == current_pid {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                let is_drag_select = drag_dist >= 12.0 && elapsed >= Duration::from_millis(120);

                // 按住修饰键（Ctrl/Alt/Shift/Win）拖拽通常是截图、多选或缩放操作，不触发静默划词
                let modifier_down = unsafe {
                    ((GetAsyncKeyState(VK_CONTROL as i32) as u16) & 0x8000 != 0)
                        || ((GetAsyncKeyState(VK_MENU as i32) as u16) & 0x8000 != 0)
                        || ((GetAsyncKeyState(VK_SHIFT as i32) as u16) & 0x8000 != 0)
                        || ((GetAsyncKeyState(VK_LWIN as i32) as u16) & 0x8000 != 0)
                        || ((GetAsyncKeyState(VK_RWIN as i32) as u16) & 0x8000 != 0)
                };
                if modifier_down {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                let now = Instant::now();
                let is_double_click = if let Some(prev) = last_click_up {
                    let cdx = (pt.x - last_click_pos.0) as f64;
                    let cdy = (pt.y - last_click_pos.1) as f64;
                    drag_dist < 8.0
                        && (cdx * cdx + cdy * cdy).sqrt() < 8.0
                        && now.duration_since(prev) <= Duration::from_millis(450)
                } else {
                    false
                };

                if is_drag_select || is_double_click {
                    last_click_up = None;
                    let app_clone = app.clone();
                    on_select(app_clone);
                } else {
                    last_click_up = Some(now);
                    last_click_pos = (pt.x, pt.y);
                }
            }

            was_down = is_down;
        }
    });
}

#[cfg(not(target_os = "windows"))]
pub fn start_mouse_watcher<F>(_app: AppHandle, _enabled: Arc<AtomicBool>, _on_select: F)
where
    F: Fn(AppHandle) + Send + Sync + 'static,
{
}
