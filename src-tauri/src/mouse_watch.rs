use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
#[cfg(target_os = "windows")]
use std::sync::{Mutex, OnceLock};
use tauri::AppHandle;

#[cfg(target_os = "windows")]
#[derive(Clone, Copy)]
struct ToolbarAnchor {
    hwnd: isize,
    win_left: i32,
    win_top: i32,
    toolbar_x: i32,
    toolbar_y: i32,
}

#[cfg(target_os = "windows")]
fn toolbar_anchor_store() -> &'static Mutex<Option<ToolbarAnchor>> {
    static STORE: OnceLock<Mutex<Option<ToolbarAnchor>>> = OnceLock::new();
    STORE.get_or_init(|| Mutex::new(None))
}

/// 记录悬浮胶囊弹出时的前景源窗口位置，用于后续拖动源窗口时实时跟随移动。
#[cfg(target_os = "windows")]
pub fn capture_toolbar_anchor(toolbar_x: i32, toolbar_y: i32) {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowRect};

    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.is_null() {
        return;
    }
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    if unsafe { GetWindowRect(hwnd, &mut rect) != 0 } {
        if let Ok(mut guard) = toolbar_anchor_store().lock() {
            *guard = Some(ToolbarAnchor {
                hwnd: hwnd as isize,
                win_left: rect.left,
                win_top: rect.top,
                toolbar_x,
                toolbar_y,
            });
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn capture_toolbar_anchor(_toolbar_x: i32, _toolbar_y: i32) {}

#[cfg(target_os = "windows")]
pub fn clear_toolbar_anchor() {
    if let Ok(mut guard) = toolbar_anchor_store().lock() {
        *guard = None;
    }
}

#[cfg(not(target_os = "windows"))]
pub fn clear_toolbar_anchor() {}

#[cfg(target_os = "windows")]
static WHEEL_SCROLLED: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "windows")]
unsafe extern "system" fn mouse_wheel_hook_proc(
    code: i32,
    wparam: usize,
    lparam: isize,
) -> isize {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, WM_MOUSEHWHEEL, WM_MOUSEWHEEL,
    };
    if code >= 0 && (wparam == WM_MOUSEWHEEL as usize || wparam == WM_MOUSEHWHEEL as usize) {
        WHEEL_SCROLLED.store(true, Ordering::Relaxed);
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

#[cfg(target_os = "windows")]
fn start_mouse_wheel_hook() {
    use std::thread;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetMessageW, SetWindowsHookExW, UnhookWindowsHookEx, MSG, WH_MOUSE_LL,
    };

    thread::spawn(|| unsafe {
        let hook = SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_wheel_hook_proc), std::ptr::null_mut(), 0);
        if hook.is_null() {
            return;
        }
        let mut msg = MSG {
            hwnd: std::ptr::null_mut(),
            message: 0,
            wParam: 0,
            lParam: 0,
            time: 0,
            pt: windows_sys::Win32::Foundation::POINT { x: 0, y: 0 },
        };
        while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {}
        let _ = UnhookWindowsHookEx(hook);
    });
}

#[cfg(target_os = "windows")]
fn take_wheel_scrolled() -> bool {
    WHEEL_SCROLLED.swap(false, Ordering::Relaxed)
}

#[cfg(target_os = "windows")]
fn is_on_window_caption(hwnd: *mut core::ffi::c_void, pt: windows_sys::Win32::Foundation::POINT) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SendMessageTimeoutW, HTCAPTION, SMTO_ABORTIFHUNG, WM_NCHITTEST,
    };

    if hwnd.is_null() {
        return false;
    }
    let lparam = ((pt.y as u16 as usize) << 16) | (pt.x as u16 as usize);
    let mut result: usize = 0;
    let ok = unsafe {
        SendMessageTimeoutW(
            hwnd,
            WM_NCHITTEST,
            0,
            lparam as isize,
            SMTO_ABORTIFHUNG,
            20,
            &mut result,
        )
    };
    ok != 0 && result as i32 == HTCAPTION as i32
}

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
fn is_editable_class_name(hwnd: *mut core::ffi::c_void) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetClassNameW;

    let mut buf = [0u16; 128];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return false;
    }
    let class_name = String::from_utf16_lossy(&buf[..len as usize]).to_ascii_lowercase();
    class_name.contains("edit")
        || class_name.contains("scintilla")
        || class_name.contains("textbox")
        || class_name.contains("consolewindowclass")
        || class_name.contains("cascadia_hosting_window_class")
}

/// 检测当前输入焦点或鼠标所在位置是否处于输入框 / 可编辑区域 / 终端中。
/// 命中时跳过静默划词，避免抢走输入框焦点影响打字或退格替换。
#[cfg(target_os = "windows")]
fn is_in_editable_input(pt: windows_sys::Win32::Foundation::POINT) -> bool {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetGUIThreadInfo, GetWindowThreadProcessId, WindowFromPoint,
        GUITHREADINFO, GUI_CARETBLINKING,
    };

    let fg_hwnd = unsafe { GetForegroundWindow() };
    let thread_id = if !fg_hwnd.is_null() {
        unsafe { GetWindowThreadProcessId(fg_hwnd, std::ptr::null_mut()) }
    } else {
        0
    };

    if thread_id != 0 {
        let mut gti = GUITHREADINFO {
            cbSize: std::mem::size_of::<GUITHREADINFO>() as u32,
            flags: 0,
            hwndActive: std::ptr::null_mut(),
            hwndFocus: std::ptr::null_mut(),
            hwndCapture: std::ptr::null_mut(),
            hwndMenuOwner: std::ptr::null_mut(),
            hwndMoveSize: std::ptr::null_mut(),
            hwndCaret: std::ptr::null_mut(),
            rcCaret: RECT {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            },
        };
        if unsafe { GetGUIThreadInfo(thread_id, &mut gti) != 0 } {
            // 0. 正在移动或缩放窗口/面板
            if !gti.hwndMoveSize.is_null() {
                return true;
            }
            // 1. 存在闪烁文本插入符（Caret），说明正在可编辑输入框内
            if !gti.hwndCaret.is_null() || (gti.flags & GUI_CARETBLINKING) != 0 {
                return true;
            }
            // 2. 焦点控件属于常见输入框或终端
            if !gti.hwndFocus.is_null() && is_editable_class_name(gti.hwndFocus) {
                return true;
            }
        }
    }

    // 3. 鼠标松开坐标下的窗口属于常见输入框或终端
    let pt_hwnd = unsafe { WindowFromPoint(pt) };
    if !pt_hwnd.is_null() && is_editable_class_name(pt_hwnd) {
        return true;
    }

    false
}

#[cfg(target_os = "windows")]
fn current_cursor_handle() -> *mut core::ffi::c_void {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetCursorInfo, CURSORINFO};

    let mut ci = CURSORINFO {
        cbSize: std::mem::size_of::<CURSORINFO>() as u32,
        flags: 0,
        hCursor: std::ptr::null_mut(),
        ptScreenPos: POINT { x: 0, y: 0 },
    };
    if unsafe { GetCursorInfo(&mut ci) != 0 } {
        ci.hCursor
    } else {
        std::ptr::null_mut()
    }
}

#[cfg(target_os = "windows")]
fn is_resize_or_drag_cursor(cursor: *mut core::ffi::c_void) -> bool {
    use std::sync::OnceLock;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        LoadCursorW, IDC_APPSTARTING, IDC_NO, IDC_SIZEALL, IDC_SIZENESW, IDC_SIZENS, IDC_SIZENWSE,
        IDC_SIZEWE, IDC_WAIT,
    };

    if cursor.is_null() {
        return false;
    }
    static BLOCKED: OnceLock<[usize; 8]> = OnceLock::new();
    let handles = BLOCKED.get_or_init(|| unsafe {
        [
            LoadCursorW(std::ptr::null_mut(), IDC_SIZEWE) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_SIZENS) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_SIZENWSE) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_SIZENESW) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_SIZEALL) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_NO) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_WAIT) as usize,
            LoadCursorW(std::ptr::null_mut(), IDC_APPSTARTING) as usize,
        ]
    });
    let val = cursor as usize;
    handles.contains(&val)
}

#[cfg(target_os = "windows")]
fn is_ibeam_cursor(cursor: *mut core::ffi::c_void) -> bool {
    use std::sync::OnceLock;
    use windows_sys::Win32::UI::WindowsAndMessaging::{LoadCursorW, IDC_IBEAM};
    if cursor.is_null() {
        return false;
    }
    static IBEAM: OnceLock<usize> = OnceLock::new();
    let ibeam = *IBEAM.get_or_init(|| unsafe { LoadCursorW(std::ptr::null_mut(), IDC_IBEAM) as usize });
    cursor as usize == ibeam
}

/// 检测前台窗口是否属于系统截图或常见第三方截图遮罩进程，
/// 避免在框选截图（如 Win+Shift+S）松开鼠标时误发 Ctrl+C 干扰系统截图剪贴板。
#[cfg(target_os = "windows")]
fn is_screenshot_tool_window(hwnd: *mut core::ffi::c_void) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowTextW;

    if hwnd.is_null() {
        return false;
    }
    let mut buf = [0u16; 256];
    let len = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return false;
    }
    let title = String::from_utf16_lossy(&buf[..len as usize]).to_ascii_lowercase();
    title.contains("screen clipping")
        || title.contains("snipping tool")
        || title.contains("截图工具")
        || title.contains("屏幕截图")
        || title.contains("snipaste")
}

/// 判断前台窗口是否为 VS Code 等 Electron 代码编辑器（这些编辑器在无选区按 Ctrl+C 会复制整行，
/// 因此仅在 I-beam 文本光标下才允许触发静默划词，避免拖拽标签栏/分割线/滚动条时误弹悬浮胶囊）。
#[cfg(target_os = "windows")]
fn is_code_editor_window(hwnd: *mut core::ffi::c_void) -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowTextW;

    if hwnd.is_null() {
        return false;
    }
    let mut buf = [0u16; 256];
    let len = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return false;
    }
    let title = String::from_utf16_lossy(&buf[..len as usize]).to_ascii_lowercase();
    title.ends_with("visual studio code")
        || title.ends_with(" - cursor")
        || title.ends_with(" - windsurf")
        || title.ends_with(" - vscodium")
}

#[cfg(target_os = "windows")]
fn is_point_inside_toolbar(app: &AppHandle, pt: windows_sys::Win32::Foundation::POINT) -> bool {
    use tauri::Manager;
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        if let (Ok(pos), Ok(size)) = (toolbar.outer_position(), toolbar.outer_size()) {
            let x1 = pos.x;
            let y1 = pos.y;
            let x2 = x1 + size.width as i32;
            let y2 = y1 + size.height as i32;
            return pt.x >= x1 && pt.x <= x2 && pt.y >= y1 && pt.y <= y2;
        }
    }
    false
}

#[cfg(target_os = "windows")]
fn should_dismiss_toolbar_on_key() -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_BACK, VK_DELETE, VK_ESCAPE, VK_RETURN, VK_SPACE,
    };

    let special_keys = [
        VK_BACK as i32,
        VK_DELETE as i32,
        VK_ESCAPE as i32,
        VK_RETURN as i32,
        VK_SPACE as i32,
    ];
    for vk in special_keys {
        if unsafe { (GetAsyncKeyState(vk) as u16) & 0x8000 != 0 } {
            return true;
        }
    }
    // 字母与数字键 (0-9, A-Z)
    for vk in 0x30i32..=0x5Ai32 {
        if unsafe { (GetAsyncKeyState(vk) as u16) & 0x8000 != 0 } {
            return true;
        }
    }
    false
}

#[cfg(target_os = "windows")]
pub fn start_mouse_watcher<F>(app: AppHandle, enabled: Arc<AtomicBool>, on_select: F)
where
    F: Fn(AppHandle) + Send + Sync + 'static,
{
    use std::thread;
    use std::time::{Duration, Instant};
    use tauri::Manager;
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LBUTTON, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowThreadProcessId,
    };

    let current_pid = std::process::id();
    start_mouse_wheel_hook();

    thread::spawn(move || {
        let mut was_down = false;
        let mut down_pos = (0i32, 0i32);
        let mut down_time = Instant::now();
        let mut down_blocked_cursor = false;
        let mut down_was_ibeam = false;
        let mut last_click_up: Option<Instant> = None;
        let mut last_click_pos = (0i32, 0i32);

        loop {
            thread::sleep(Duration::from_millis(25));

            let mut pt = POINT { x: 0, y: 0 };
            let got_pos = unsafe { GetCursorPos(&mut pt) != 0 };

            // 悬浮栏设为不抢焦点模式后，当用户点击外部区域或开始输入/退格/删除时自动隐藏
            let toolbar_visible = app
                .get_webview_window("toolbar")
                .and_then(|w| w.is_visible().ok())
                .unwrap_or(false);

            let is_down = unsafe { (GetAsyncKeyState(VK_LBUTTON as i32) as u16) & 0x8000 != 0 };

            let wheel_scrolled = take_wheel_scrolled();

            if toolbar_visible {
                let mut should_hide = should_dismiss_toolbar_on_key() || wheel_scrolled;

                let anchor = toolbar_anchor_store().lock().ok().and_then(|g| *g);
                if !should_hide {
                    if let Some(a) = anchor {
                        use windows_sys::Win32::Foundation::RECT;
                        use windows_sys::Win32::UI::WindowsAndMessaging::{
                            GetWindowRect, IsIconic, IsWindow,
                        };
                        let hwnd = a.hwnd as *mut core::ffi::c_void;
                        let fg_hwnd = unsafe { GetForegroundWindow() };
                        let mut fg_pid = 0u32;
                        if !fg_hwnd.is_null() {
                            unsafe {
                                GetWindowThreadProcessId(fg_hwnd, &mut fg_pid);
                            }
                        }

                        if unsafe { IsWindow(hwnd) == 0 || IsIconic(hwnd) != 0 }
                            || (!fg_hwnd.is_null() && fg_hwnd != hwnd && fg_pid != current_pid)
                        {
                            should_hide = true;
                        } else {
                            let mut rect = RECT {
                                left: 0,
                                top: 0,
                                right: 0,
                                bottom: 0,
                            };
                            if unsafe { GetWindowRect(hwnd, &mut rect) != 0 } {
                                let dx = rect.left - a.win_left;
                                let dy = rect.top - a.win_top;
                                if dx != 0 || dy != 0 {
                                    let new_x = a.toolbar_x + dx;
                                    let new_y = a.toolbar_y + dy;
                                    if let Some(toolbar) = app.get_webview_window("toolbar") {
                                        let _ = toolbar.set_position(
                                            tauri::PhysicalPosition::new(new_x, new_y),
                                        );
                                    }
                                    if let Ok(mut guard) = toolbar_anchor_store().lock() {
                                        *guard = Some(ToolbarAnchor {
                                            hwnd: a.hwnd,
                                            win_left: rect.left,
                                            win_top: rect.top,
                                            toolbar_x: new_x,
                                            toolbar_y: new_y,
                                        });
                                    }
                                }
                            }
                        }
                    }
                }

                // 点击胶囊外部时自动隐藏（但按住源窗口标题栏/浏览器顶栏拖动窗口时保留胶囊以继续跟随）
                if !should_hide
                    && is_down
                    && !was_down
                    && got_pos
                    && !is_point_inside_toolbar(&app, pt)
                {
                    let dragging_caption = anchor
                        .map(|a| {
                            let in_top_bar = pt.y >= a.win_top
                                && pt.y <= a.win_top + 48
                                && pt.x >= a.win_left;
                            in_top_bar
                                || is_on_window_caption(a.hwnd as *mut core::ffi::c_void, pt)
                        })
                        .unwrap_or(false);
                    if !dragging_caption {
                        should_hide = true;
                    }
                }

                if should_hide {
                    if let Some(toolbar) = app.get_webview_window("toolbar") {
                        let _ = toolbar.hide();
                    }
                    clear_toolbar_anchor();
                }
            } else {
                clear_toolbar_anchor();
            }

            if !enabled.load(Ordering::Relaxed) {
                was_down = is_down;
                continue;
            }

            if !got_pos {
                was_down = is_down;
                continue;
            }

            if is_down && !was_down {
                down_pos = (pt.x, pt.y);
                down_time = Instant::now();
                let cur = current_cursor_handle();
                down_blocked_cursor = is_resize_or_drag_cursor(cur);
                down_was_ibeam = is_ibeam_cursor(cur);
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

                let up_cursor = current_cursor_handle();
                // 跳过调整大小 / 移动 / 禁止等非选区光标拖拽（如 VS Code 分割线、面板边框、滚动条）
                if down_blocked_cursor || is_resize_or_drag_cursor(up_cursor) {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                // 跳过系统截图 / 第三方截图工具框选遮罩，防止干扰剪贴板
                if is_screenshot_tool_window(fg_hwnd) {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                // VS Code 等代码编辑器在无选区按 Ctrl+C 会复制整行，仅在文本 I-beam 光标下允许静默划词
                if is_code_editor_window(fg_hwnd) && !down_was_ibeam && !is_ibeam_cursor(up_cursor) {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                let is_drag_select = drag_dist >= 10.0 && elapsed >= Duration::from_millis(80);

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
                    // 若当前处于输入框 / 可编辑区域 / 终端，不触发自动悬浮栏以免抢焦点影响输入
                    if is_in_editable_input(pt) {
                        was_down = is_down;
                        continue;
                    }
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

#[cfg(target_os = "macos")]
mod macos_cg {
    use std::ffi::c_void;

    #[repr(C)]
    #[derive(Clone, Copy)]
    pub struct CGPoint {
        pub x: f64,
        pub y: f64,
    }

    pub const HID_SYSTEM_STATE: u32 = 1;
    pub const LEFT_MOUSE_BUTTON: u32 = 0;

    // CGEventFlags masks
    pub const FLAG_SHIFT: u64 = 0x0002_0000;
    pub const FLAG_CONTROL: u64 = 0x0004_0000;
    pub const FLAG_ALTERNATE: u64 = 0x0008_0000;
    pub const FLAG_COMMAND: u64 = 0x0010_0000;

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        pub fn CGEventSourceButtonState(state_id: u32, button: u32) -> bool;
        pub fn CGEventSourceFlagsState(state_id: u32) -> u64;
        pub fn CGEventSourceKeyState(state_id: u32, key: u16) -> bool;
        pub fn CGEventCreate(source: *const c_void) -> *const c_void;
        pub fn CGEventGetLocation(event: *const c_void) -> CGPoint;
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        pub fn CFRelease(cf: *const c_void);
    }

    pub fn cursor_position() -> Option<(f64, f64)> {
        unsafe {
            let ev = CGEventCreate(std::ptr::null());
            if ev.is_null() {
                return None;
            }
            let pt = CGEventGetLocation(ev);
            CFRelease(ev);
            Some((pt.x, pt.y))
        }
    }

    pub fn is_left_button_down() -> bool {
        unsafe { CGEventSourceButtonState(HID_SYSTEM_STATE, LEFT_MOUSE_BUTTON) }
    }

    pub fn is_modifier_down() -> bool {
        let flags = unsafe { CGEventSourceFlagsState(HID_SYSTEM_STATE) };
        (flags & (FLAG_SHIFT | FLAG_CONTROL | FLAG_ALTERNATE | FLAG_COMMAND)) != 0
    }

    pub fn should_dismiss_toolbar_on_key() -> bool {
        // Common macOS virtual keycodes: Backspace(51), Delete(117), Escape(53), Return(36), Space(49),
        // plus standard alphanumeric keys.
        const DISMISS_KEYS: &[u16] = &[
            51, 117, 53, 36, 49, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19,
            20, 21, 22, 23, 25, 26, 28, 29, 31, 32, 34, 35, 37, 38, 40, 45, 46,
        ];
        DISMISS_KEYS
            .iter()
            .any(|&vk| unsafe { CGEventSourceKeyState(HID_SYSTEM_STATE, vk) })
    }
}

#[cfg(target_os = "macos")]
fn is_point_inside_toolbar_macos(app: &AppHandle, pt: (f64, f64)) -> bool {
    use tauri::Manager;
    if let Some(toolbar) = app.get_webview_window("toolbar") {
        let scale = toolbar.scale_factor().unwrap_or(1.0);
        if let (Ok(pos), Ok(size)) = (toolbar.outer_position(), toolbar.outer_size()) {
            let x1 = pos.x as f64 / scale;
            let y1 = pos.y as f64 / scale;
            let x2 = x1 + size.width as f64 / scale;
            let y2 = y1 + size.height as f64 / scale;
            return pt.0 >= x1 && pt.0 <= x2 && pt.1 >= y1 && pt.1 <= y2;
        }
    }
    false
}

#[cfg(target_os = "macos")]
fn frontmost_pid_macos() -> Option<i32> {
    use objc2_app_kit::NSWorkspace;
    let ws = NSWorkspace::sharedWorkspace();
    let app = ws.frontmostApplication()?;
    Some(app.processIdentifier())
}

#[cfg(target_os = "macos")]
pub fn start_mouse_watcher<F>(app: AppHandle, enabled: Arc<AtomicBool>, on_select: F)
where
    F: Fn(AppHandle) + Send + Sync + 'static,
{
    use std::thread;
    use std::time::{Duration, Instant};
    use tauri::Manager;

    let current_pid = std::process::id() as i32;

    thread::spawn(move || {
        let mut was_down = false;
        let mut down_pos = (0.0f64, 0.0f64);
        let mut down_time = Instant::now();
        let mut last_click_up: Option<Instant> = None;
        let mut last_click_pos = (0.0f64, 0.0f64);

        loop {
            thread::sleep(Duration::from_millis(25));

            let pos = macos_cg::cursor_position();
            let is_down = macos_cg::is_left_button_down();

            let toolbar_visible = app
                .get_webview_window("toolbar")
                .and_then(|w| w.is_visible().ok())
                .unwrap_or(false);

            if toolbar_visible {
                let clicked_outside = match pos {
                    Some(pt) => is_down && !was_down && !is_point_inside_toolbar_macos(&app, pt),
                    None => false,
                };
                if macos_cg::should_dismiss_toolbar_on_key() || clicked_outside {
                    if let Some(toolbar) = app.get_webview_window("toolbar") {
                        let _ = toolbar.hide();
                    }
                }
            }

            if !enabled.load(Ordering::Relaxed) {
                was_down = is_down;
                continue;
            }

            let Some(pt) = pos else {
                was_down = is_down;
                continue;
            };

            if is_down && !was_down {
                down_pos = pt;
                down_time = Instant::now();
            } else if !is_down && was_down {
                let dx = pt.0 - down_pos.0;
                let dy = pt.1 - down_pos.1;
                let drag_dist = (dx * dx + dy * dy).sqrt();
                let elapsed = down_time.elapsed();

                if frontmost_pid_macos() == Some(current_pid) {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                if macos_cg::is_modifier_down() {
                    was_down = is_down;
                    last_click_up = None;
                    continue;
                }

                let is_drag_select = drag_dist >= 10.0 && elapsed >= Duration::from_millis(80);

                let now = Instant::now();
                let is_double_click = if let Some(prev) = last_click_up {
                    let cdx = pt.0 - last_click_pos.0;
                    let cdy = pt.1 - last_click_pos.1;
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
                    last_click_pos = pt;
                }
            }

            was_down = is_down;
        }
    });
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn start_mouse_watcher<F>(_app: AppHandle, _enabled: Arc<AtomicBool>, _on_select: F)
where
    F: Fn(AppHandle) + Send + Sync + 'static,
{
}
