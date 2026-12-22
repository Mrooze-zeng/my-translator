use base64::engine::general_purpose::STANDARD;
use base64::Engine;

/// 使用 Windows 10/11 原生离线 OCR 引擎（Windows.Media.Ocr）识别 PNG Base64 图像文字。
/// 免 API Key、免下载模型，离线可用。
#[cfg(target_os = "windows")]
pub fn recognize_image_offline(image_base64: &str) -> Result<String, String> {
    use std::fs;
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let bytes = STANDARD
        .decode(image_base64)
        .map_err(|e| format!("解码截图数据失败: {e}"))?;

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
Write-Output $result.Text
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

    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        return Err("本地 OCR 未在截图中识别到文字，请尝试框选更清晰的区域或切换视觉大模型 OCR".to_string());
    }

    Ok(text)
}

#[cfg(not(target_os = "windows"))]
pub fn recognize_image_offline(_image_base64: &str) -> Result<String, String> {
    Err("当前系统暂不支持 Windows 本地离线 OCR，请在设置中切换为视觉大模型 OCR".to_string())
}
