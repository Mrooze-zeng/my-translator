use base64::engine::general_purpose::STANDARD;
use base64::Engine;

fn is_cjk(c: char) -> bool {
    matches!(
        c as u32,
        0x4E00..=0x9FFF   // CJK Unified Ideographs
            | 0x3400..=0x4DBF // CJK Extension A
            | 0x3000..=0x303F // CJK Symbols & Punctuation
            | 0x3040..=0x309F // Hiragana
            | 0x30A0..=0x30FF // Katakana
            | 0xAC00..=0xD7AF // Hangul
            | 0xFF00..=0xFFEF // Fullwidth Forms
    )
}

/// 清理 Windows.Media.Ocr 在中文/日文/韩文字符之间自动插入的多余空格，
/// 同时保留英文单词之间的正常空格。
pub fn clean_ocr_spaces(raw: &str) -> String {
    let chars: Vec<char> = raw.chars().collect();
    let mut out = String::with_capacity(raw.len());
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c == ' ' || c == '\t' {
            let prev = out.chars().last();
            let mut j = i;
            while j < chars.len() && (chars[j] == ' ' || chars[j] == '\t') {
                j += 1;
            }
            let next = chars.get(j).copied();
            let skip_space = matches!((prev, next), (Some(p), Some(n)) if is_cjk(p) && is_cjk(n));
            if !skip_space && prev.is_some() && next.is_some() && next != Some('\n') {
                out.push(' ');
            }
            i = j;
        } else if c != '\r' {
            out.push(c);
            i += 1;
        } else {
            i += 1;
        }
    }
    out.lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

/// 对截图做轻量图像预处理以显著提升 Windows.Media.Ocr 对小字号/低对比度文字的识别准确率：
/// 1) 依据分辨率自动 2x / 3x Lanczos3 放大（避免过小文字识别漏字或错字）；
/// 2) 轻微锐化边缘 + 转高清晰灰度图后输出 PNG。
#[cfg(target_os = "windows")]
fn preprocess_image_for_ocr(png_bytes: &[u8]) -> Result<Vec<u8>, String> {
    use image::imageops::FilterType;
    use image::{ImageFormat, ImageReader};
    use std::io::Cursor;

    let reader = ImageReader::new(Cursor::new(png_bytes))
        .with_guessed_format()
        .map_err(|e| format!("读取截图格式失败: {e}"))?;
    let img = reader
        .decode()
        .map_err(|e| format!("解码截图图像失败: {e}"))?;

    let (w, h) = (img.width(), img.height());
    let scale = if h < 120 && w < 800 {
        3
    } else if w < 1800 && h < 1200 {
        2
    } else {
        1
    };

    let scaled = if scale > 1 {
        img.resize_exact(w * scale, h * scale, FilterType::Lanczos3)
    } else {
        img
    };

    // 转灰度 + 轻微增强对比度与锐化，突出文字边缘
    let enhanced = scaled.grayscale().adjust_contrast(12.0).unsharpen(0.8, 2);

    let mut out = Vec::new();
    enhanced
        .write_to(&mut Cursor::new(&mut out), ImageFormat::Png)
        .map_err(|e| format!("编码预处理截图失败: {e}"))?;
    Ok(out)
}

/// 使用 Windows 10/11 原生离线 OCR 引擎（Windows.Media.Ocr）识别 PNG Base64 图像文字。
/// 免 API Key、免下载模型，离线可用。
#[cfg(target_os = "windows")]
pub fn recognize_image_offline(image_base64: &str) -> Result<String, String> {
    use std::fs;
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let raw_bytes = STANDARD
        .decode(image_base64)
        .map_err(|e| format!("解码截图数据失败: {e}"))?;

    // 预处理失败时回退原图，确保稳定可用
    let bytes = preprocess_image_for_ocr(&raw_bytes).unwrap_or(raw_bytes);

    let temp_path = std::env::temp_dir().join(format!("yike_ocr_{}.png", uuid::Uuid::new_v4()));
    fs::write(&temp_path, bytes).map_err(|e| format!("写入临时截图失败: {e}"))?;

    // Pure ASCII PowerShell script to avoid Windows PowerShell 5.1 GBK/UTF-8 decoding errors
    let ps_script = r#"
param([string]$ImgPath)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImgPath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) {
    $lang = New-Object Windows.Globalization.Language("zh-Hans-CN")
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
}
if ($null -eq $engine) {
    $lang = New-Object Windows.Globalization.Language("en-US")
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
}
if ($null -eq $engine) {
    throw "NO_OCR_LANGUAGE_PACK"
}

$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$lines = $result.Lines | ForEach-Object { $_.Text }
if ($lines) {
    Write-Output ($lines -join "`n")
} else {
    Write-Output $result.Text
}
"#;

    let script_path = std::env::temp_dir().join(format!("yike_ocr_{}.ps1", uuid::Uuid::new_v4()));
    if let Err(e) = fs::write(&script_path, ps_script) {
        let _ = fs::remove_file(&temp_path);
        return Err(format!("写入 OCR 脚本失败: {e}"));
    }

    let output = Command::new("powershell")
        .creation_flags(CREATE_NO_WINDOW)
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            &script_path.to_string_lossy(),
            "-ImgPath",
            &temp_path.to_string_lossy(),
        ])
        .output();

    let _ = fs::remove_file(&temp_path);
    let _ = fs::remove_file(&script_path);

    let output = output.map_err(|e| format!("调用 Windows 本地 OCR 失败: {e}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        if stderr.contains("NO_OCR_LANGUAGE_PACK") {
            return Err("未找到可用的 Windows 本地 OCR 语言包，请在系统设置中安装中文或英文语言包，或切换为视觉大模型 OCR。".to_string());
        }
        return Err(format!("本地 OCR 执行失败: {}", stderr.trim()));
    }

    let raw_text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let text = clean_ocr_spaces(&raw_text);
    if text.is_empty() {
        return Err("本地 OCR 未在截图中识别到文字，请尝试框选更清晰的区域或切换视觉大模型 OCR".to_string());
    }

    Ok(text)
}

#[cfg(not(target_os = "windows"))]
pub fn recognize_image_offline(_image_base64: &str) -> Result<String, String> {
    Err("当前系统暂不支持 Windows 本地离线 OCR，请在设置中切换为视觉大模型 OCR".to_string())
}
