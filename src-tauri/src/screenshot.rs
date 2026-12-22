use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use image::{DynamicImage, ImageFormat, RgbaImage};
use std::io::Cursor;
use std::sync::Mutex;
use xcap::Monitor;

/// 缓存最近一次截取的全屏图像与尺寸，供框选窗口渲染与裁剪。
pub struct ScreenshotState {
    pub image: Mutex<Option<RgbaImage>>,
}

impl Default for ScreenshotState {
    fn default() -> Self {
        Self {
            image: Mutex::new(None),
        }
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapturedScreen {
    pub data_url: String,
    pub width: u32,
    pub height: u32,
}

fn encode_png_data_url(img: &DynamicImage) -> Result<String, String> {
    let mut buf = Vec::new();
    img.write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
        .map_err(|e| format!("PNG 编码失败: {e}"))?;
    Ok(format!("data:image/png;base64,{}", STANDARD.encode(buf)))
}

/// 截取主显示器（后续可扩展多屏光标定位）。
pub fn capture_primary_screen(state: &ScreenshotState) -> Result<CapturedScreen, String> {
    let monitors = Monitor::all().map_err(|e| format!("枚举显示器失败: {e}"))?;
    let monitor = monitors
        .into_iter()
        .find(|m| m.is_primary().unwrap_or(false))
        .or_else(|| Monitor::all().ok().and_then(|mut list| list.pop()))
        .ok_or_else(|| "未找到可用显示器".to_string())?;

    let rgba = monitor
        .capture_image()
        .map_err(|e| format!("截取屏幕失败: {e}"))?;
    let width = rgba.width();
    let height = rgba.height();

    let dynamic = DynamicImage::ImageRgba8(rgba.clone());
    let data_url = encode_png_data_url(&dynamic)?;

    let mut guard = state
        .image
        .lock()
        .map_err(|_| "截图缓存锁异常".to_string())?;
    *guard = Some(rgba);

    Ok(CapturedScreen {
        data_url,
        width,
        height,
    })
}

/// 根据前端传入的真实像素坐标裁剪图像，返回 PNG Base64 字符串（不含 data URL 前缀）。
pub fn crop_captured_base64(
    state: &ScreenshotState,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<String, String> {
    let guard = state
        .image
        .lock()
        .map_err(|_| "截图缓存锁异常".to_string())?;
    let rgba = guard
        .as_ref()
        .ok_or_else(|| "没有可用的截图缓存，请重新截图".to_string())?;

    if width < 8 || height < 8 {
        return Err("选区过小，请重新框选".to_string());
    }

    let safe_x = x.min(rgba.width().saturating_sub(1));
    let safe_y = y.min(rgba.height().saturating_sub(1));
    let safe_w = width.min(rgba.width() - safe_x);
    let safe_h = height.min(rgba.height() - safe_y);

    let cropped = image::imageops::crop_imm(rgba, safe_x, safe_y, safe_w, safe_h).to_image();
    let dynamic = DynamicImage::ImageRgba8(cropped);

    let mut buf = Vec::new();
    dynamic
        .write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
        .map_err(|e| format!("裁剪图片编码失败: {e}"))?;
    Ok(STANDARD.encode(buf))
}

pub fn clear_capture(state: &ScreenshotState) {
    if let Ok(mut guard) = state.image.lock() {
        *guard = None;
    }
}
