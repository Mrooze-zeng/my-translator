use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OcrLanguage {
    pub tag: String,
    pub display_name: String,
}

fn is_cjk(c: char) -> bool {
    matches!(
        c as u32,
        0x4E00..=0x9FFF
            | 0x3400..=0x4DBF
            | 0x3000..=0x303F
            | 0x3040..=0x309F
            | 0x30A0..=0x30FF
            | 0xAC00..=0xD7AF
            | 0xFF00..=0xFFEF
    )
}

/// 清理 Windows.Media.Ocr 在中文/日文/韩文字符之间自动插入的多余空格，
/// 同时保留英文/拉丁单词之间的正常空格。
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

#[cfg(target_os = "windows")]
fn run_ps_script(ps_script: &str, extra_args: &[&str]) -> Result<String, String> {
    use std::fs;
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let script_path = std::env::temp_dir().join(format!("light_translator_ocr_{}.ps1", uuid::Uuid::new_v4()));
    fs::write(&script_path, ps_script).map_err(|e| format!("写入 OCR 脚本失败: {e}"))?;

    let mut args = vec![
        "-NoProfile".to_string(),
        "-NonInteractive".to_string(),
        "-ExecutionPolicy".to_string(),
        "Bypass".to_string(),
        "-File".to_string(),
        script_path.to_string_lossy().to_string(),
    ];
    for a in extra_args {
        args.push((*a).to_string());
    }

    let output = Command::new("powershell")
        .creation_flags(CREATE_NO_WINDOW)
        .args(&args)
        .output();

    let _ = fs::remove_file(&script_path);

    let output = output.map_err(|e| format!("调用 Windows 本地 OCR 失败: {e}"))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        if stderr.contains("NO_OCR_LANGUAGE_PACK") {
            return Err("未找到可用的 Windows 本地 OCR 语言包，请在系统设置中安装对应语言包，或切换为视觉大模型 OCR。".to_string());
        }
        return Err(format!("本地 OCR 执行失败: {}", stderr.trim()));
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

/// 枚举当前 Windows 系统已安装的所有离线 OCR 语言包。
#[cfg(target_os = "windows")]
pub fn list_installed_ocr_languages() -> Vec<OcrLanguage> {
    let ps = r#"
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]
$langs = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
foreach ($l in $langs) {
    Write-Output ($l.LanguageTag + "|" + $l.DisplayName)
}
"#;
    let Ok(out) = run_ps_script(ps, &[]) else {
        return Vec::new();
    };
    out.lines()
        .filter_map(|line| {
            let mut parts = line.splitn(2, '|');
            let tag = parts.next()?.trim();
            let name = parts.next().unwrap_or(tag).trim();
            if tag.is_empty() {
                None
            } else {
                Some(OcrLanguage {
                    tag: tag.to_string(),
                    display_name: name.to_string(),
                })
            }
        })
        .collect()
}

#[cfg(target_os = "macos")]
fn macos_ocr_language_display_name(tag: &str) -> String {
    match tag {
        "zh-Hans" => "简体中文 (zh-Hans)",
        "zh-Hant" => "繁體中文 (zh-Hant)",
        "yue-Hans" => "粤语简体 (yue-Hans)",
        "yue-Hant" => "粵語繁體 (yue-Hant)",
        "en-US" => "English (en-US)",
        "ja-JP" => "日本語 (ja-JP)",
        "ko-KR" => "한국어 (ko-KR)",
        "fr-FR" => "Français (fr-FR)",
        "de-DE" => "Deutsch (de-DE)",
        "es-ES" => "Español (es-ES)",
        "it-IT" => "Italiano (it-IT)",
        "pt-BR" => "Português (pt-BR)",
        "ru-RU" => "Русский (ru-RU)",
        "uk-UA" => "Українська (uk-UA)",
        "th-TH" => "ไทย (th-TH)",
        "vi-VT" => "Tiếng Việt (vi-VT)",
        "ar-SA" => "العربية (ar-SA)",
        "tr-TR" => "Türkçe (tr-TR)",
        "nl-NL" => "Nederlands (nl-NL)",
        "pl-PL" => "Polski (pl-PL)",
        _ => tag,
    }
    .to_string()
}

#[cfg(target_os = "macos")]
pub fn list_installed_ocr_languages() -> Vec<OcrLanguage> {
    let script = r#"
ObjC.import("Vision");
ObjC.import("Foundation");
var req = $.VNRecognizeTextRequest.alloc.init;
var langs = req.supportedRecognitionLanguagesAndReturnError(null);
var out = [];
if (langs) {
  for (var i = 0; i < langs.count; i++) {
    out.push(ObjC.unwrap(langs.objectAtIndex(i)));
  }
}
out.join("\n");
"#;

    let output = std::process::Command::new("/usr/bin/osascript")
        .args(["-l", "JavaScript", "-e", script])
        .output();

    let Ok(out) = output else {
        return Vec::new();
    };
    if !out.status.success() {
        return Vec::new();
    }

    String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|tag| OcrLanguage {
            tag: tag.to_string(),
            display_name: macos_ocr_language_display_name(tag),
        })
        .collect()
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn list_installed_ocr_languages() -> Vec<OcrLanguage> {
    Vec::new()
}

/// 对截图做轻量图像预处理以提升 Windows.Media.Ocr 对小字号/低对比度文字的准确率。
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

    let enhanced = scaled.grayscale().adjust_contrast(12.0).unsharpen(0.8, 2);

    let mut out = Vec::new();
    enhanced
        .write_to(&mut Cursor::new(&mut out), ImageFormat::Png)
        .map_err(|e| format!("编码预处理截图失败: {e}"))?;
    Ok(out)
}

/// 使用 Windows 10/11 原生离线 OCR 引擎（Windows.Media.Ocr）识别 PNG Base64 图像文字。
/// `preferred_lang` 为 `"auto"` 或空时优先使用系统语言，否则按指定语言标签（如 `ja`, `en-US`, `zh-Hans-CN`）匹配。
#[cfg(target_os = "windows")]
pub fn recognize_image_offline(image_base64: &str, preferred_lang: &str) -> Result<String, String> {
    use std::fs;

    let raw_bytes = STANDARD
        .decode(image_base64)
        .map_err(|e| format!("解码截图数据失败: {e}"))?;

    let bytes = preprocess_image_for_ocr(&raw_bytes).unwrap_or(raw_bytes);

    let temp_path = std::env::temp_dir().join(format!("light_translator_ocr_{}.png", uuid::Uuid::new_v4()));
    fs::write(&temp_path, bytes).map_err(|e| format!("写入临时截图失败: {e}"))?;

    let ps_script = r#"
param([string]$ImgPath, [string]$LangTag)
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

$engine = $null
if ($LangTag -and $LangTag -ne "auto") {
    $available = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
    $matched = $available | Where-Object {
        $_.LanguageTag -eq $LangTag -or $_.LanguageTag.ToLower().StartsWith($LangTag.ToLower().Split('-')[0])
    } | Select-Object -First 1
    if ($null -ne $matched) {
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($matched)
    }
}
if ($null -eq $engine) {
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
}
if ($null -eq $engine) {
    $available = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages
    if ($available.Count -gt 0) {
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($available[0])
    }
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

    let temp_str = temp_path.to_string_lossy().to_string();
    let lang_arg = if preferred_lang.trim().is_empty() {
        "auto"
    } else {
        preferred_lang.trim()
    };
    let result = run_ps_script(ps_script, &["-ImgPath", &temp_str, "-LangTag", lang_arg]);
    let _ = fs::remove_file(&temp_path);

    let raw_text = result?;
    let text = clean_ocr_spaces(&raw_text);
    if text.is_empty() {
        return Err("本地 OCR 未在截图中识别到文字，请尝试切换 OCR 语言包或使用视觉大模型 OCR".to_string());
    }

    Ok(text)
}

#[cfg(target_os = "macos")]
pub fn recognize_image_offline(image_base64: &str, preferred_lang: &str) -> Result<String, String> {
    use std::fs;

    let raw_bytes = STANDARD
        .decode(image_base64)
        .map_err(|e| format!("解码截图数据失败: {e}"))?;

    let temp_path = std::env::temp_dir().join(format!(
        "light_translator_ocr_{}.png",
        uuid::Uuid::new_v4()
    ));
    fs::write(&temp_path, raw_bytes).map_err(|e| format!("写入临时截图失败: {e}"))?;

    let temp_str = temp_path.to_string_lossy().to_string();
    let lang_arg = if preferred_lang.trim().is_empty() {
        "auto"
    } else {
        preferred_lang.trim()
    };

    let script = r#"
function run(argv) {
  var imgPath = argv[0];
  var preferredLang = argv[1];
  ObjC.import("Vision");
  ObjC.import("Foundation");

  var url = $.NSURL.fileURLWithPath(imgPath);
  var handler = $.VNImageRequestHandler.alloc.initWithURLOptions(url, $.NSDictionary.dictionary);
  var req = $.VNRecognizeTextRequest.alloc.init;
  req.setRecognitionLevel($.VNRequestTextRecognitionLevelAccurate);
  req.setUsesLanguageCorrection(true);

  if (preferredLang && preferredLang !== "auto") {
    req.setRecognitionLanguages($([preferredLang, "en-US"]));
  } else {
    req.setRecognitionLanguages($(["zh-Hans", "en-US", "ja-JP", "ko-KR", "fr-FR", "es-ES"]));
  }

  var err = Ref();
  var ok = handler.performRequestsError($([req]), err);
  if (!ok) {
    var msg = err[0] ? ObjC.unwrap(err[0].localizedDescription) : "Vision OCR failed";
    throw new Error(msg);
  }

  var results = req.results;
  var lines = [];
  if (results) {
    for (var i = 0; i < results.count; i++) {
      var obs = results.objectAtIndex(i);
      var cands = obs.topCandidates(1);
      if (cands && cands.count > 0) {
        lines.push(ObjC.unwrap(cands.objectAtIndex(0).string));
      }
    }
  }
  return lines.join("\n");
}
"#;

    let output = std::process::Command::new("/usr/bin/osascript")
        .args(["-l", "JavaScript", "-e", script, &temp_str, lang_arg])
        .output();
    let _ = fs::remove_file(&temp_path);

    let out = output.map_err(|e| format!("调用 macOS Vision OCR 失败: {e}"))?;
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
        let msg = if stderr.is_empty() {
            "macOS Vision OCR 执行失败".to_string()
        } else {
            stderr
        };
        return Err(msg);
    }

    let raw_text = String::from_utf8_lossy(&out.stdout).to_string();
    let text = clean_ocr_spaces(&raw_text);
    if text.is_empty() {
        return Err("本地 OCR 未在截图中识别到文字，请尝试切换 OCR 语言或使用视觉大模型 OCR".to_string());
    }

    Ok(text)
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn recognize_image_offline(_image_base64: &str, _preferred_lang: &str) -> Result<String, String> {
    Err("当前系统暂不支持本地离线 OCR，请在设置中切换为视觉大模型 OCR".to_string())
}
