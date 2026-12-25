use crate::config::AppConfig;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranslationResult {
    pub source_text: String,
    pub translated_text: String,
    pub detected_lang: String,
    pub target_lang: String,
    pub engine: String,
}

fn http_client() -> Result<&'static Client, String> {
    static CLIENT: OnceLock<Result<Client, String>> = OnceLock::new();
    CLIENT
        .get_or_init(|| {
            Client::builder()
                .timeout(Duration::from_secs(20))
                .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
                .build()
                .map_err(|e| format!("创建 HTTP 客户端失败: {e}"))
        })
        .as_ref()
        .map_err(Clone::clone)
}

fn guess_script_lang(text: &str, target_lang: &str) -> &'static str {
    let mut has_kana = false;
    let mut has_hangul = false;
    let mut has_cjk = false;
    let mut ascii_letters = 0usize;
    let mut total_letters = 0usize;
    for c in text.chars() {
        if ('\u{3040}'..='\u{30FF}').contains(&c) {
            has_kana = true;
        } else if ('\u{AC00}'..='\u{D7AF}').contains(&c) {
            has_hangul = true;
        } else if ('\u{4E00}'..='\u{9FFF}').contains(&c) {
            has_cjk = true;
        }
        if c.is_alphabetic() {
            total_letters += 1;
            if c.is_ascii_alphabetic() {
                ascii_letters += 1;
            }
        }
    }
    if has_kana {
        "ja"
    } else if has_hangul {
        "ko"
    } else if has_cjk {
        if target_lang.starts_with("zh") {
            "en"
        } else {
            "zh-CN"
        }
    } else if total_letters > 0 && ascii_letters * 2 >= total_letters {
        "en"
    } else {
        "en"
    }
}

fn normalize_lang_for_mymemory(lang: &str) -> &str {
    match lang {
        "zh-CN" | "zh" => "zh-CN",
        "zh-TW" => "zh-TW",
        "auto" => "autodetect",
        other => other,
    }
}

fn normalize_lang_for_edge(lang: &str) -> &str {
    match lang {
        "zh-CN" | "zh" => "zh-Hans",
        "zh-TW" => "zh-Hant",
        "auto" => "",
        other => other,
    }
}

async fn get_edge_auth_token(force_refresh: bool) -> Result<String, String> {
    static TOKEN_CACHE: OnceLock<Mutex<Option<(String, Instant)>>> = OnceLock::new();
    let cache = TOKEN_CACHE.get_or_init(|| Mutex::new(None));

    if !force_refresh {
        if let Ok(guard) = cache.lock() {
            if let Some((tok, fetched_at)) = guard.as_ref() {
                if fetched_at.elapsed() < Duration::from_secs(8 * 60) {
                    return Ok(tok.clone());
                }
            }
        }
    }

    let client = http_client()?;
    let resp = client
        .get("https://edge.microsoft.com/translate/auth")
        .timeout(Duration::from_secs(6))
        .send()
        .await
        .map_err(|e| format!("Edge 授权请求失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Edge 授权返回状态码: {}", resp.status()));
    }

    let token = resp
        .text()
        .await
        .map_err(|e| format!("读取 Edge 授权失败: {e}"))?
        .trim()
        .to_string();

    if token.is_empty() {
        return Err("Edge 授权令牌为空".to_string());
    }

    if let Ok(mut guard) = cache.lock() {
        *guard = Some((token.clone(), Instant::now()));
    }
    Ok(token)
}

/// Microsoft Edge 免费翻译接口（中国大陆直连友好、免 Key、高准确率）
async fn translate_edge(
    text: &str,
    source_lang: &str,
    target_lang: &str,
) -> Result<TranslationResult, String> {
    let client = http_client()?;
    let from = normalize_lang_for_edge(if source_lang.is_empty() {
        "auto"
    } else {
        source_lang
    });
    let to = normalize_lang_for_edge(target_lang);
    let url = if from.is_empty() {
        format!(
            "https://api-edge.cognitive.microsofttranslator.com/translate?api-version=3.0&to={}",
            urlencoding::encode(to)
        )
    } else {
        format!(
            "https://api-edge.cognitive.microsofttranslator.com/translate?api-version=3.0&from={}&to={}",
            urlencoding::encode(from),
            urlencoding::encode(to)
        )
    };

    let payload = json!([{ "Text": text }]);
    let mut token = get_edge_auth_token(false).await?;
    let mut resp = client
        .post(&url)
        .timeout(Duration::from_secs(8))
        .bearer_auth(&token)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Edge 翻译请求失败: {e}"))?;

    if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
        token = get_edge_auth_token(true).await?;
        resp = client
            .post(&url)
            .timeout(Duration::from_secs(8))
            .bearer_auth(&token)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Edge 翻译重试失败: {e}"))?;
    }

    if !resp.status().is_success() {
        return Err(format!("Edge 翻译返回状态码: {}", resp.status()));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析 Edge 翻译响应失败: {e}"))?;

    let translated = body
        .pointer("/0/translations/0/text")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    if translated.is_empty() {
        return Err("Edge 翻译未返回有效文本".to_string());
    }

    let detected_lang = body
        .pointer("/0/detectedLanguage/language")
        .and_then(|v| v.as_str())
        .unwrap_or(if source_lang.is_empty() { "auto" } else { source_lang })
        .to_string();

    Ok(TranslationResult {
        source_text: text.to_string(),
        translated_text: translated,
        detected_lang,
        target_lang: target_lang.to_string(),
        engine: "edge".to_string(),
    })
}

/// Google Web 免费翻译接口（免 Key；短超时防国内网络久等，主接口 429 时自动切换 clients5 备用端点）
async fn translate_google(
    text: &str,
    source_lang: &str,
    target_lang: &str,
) -> Result<TranslationResult, String> {
    let client = http_client()?;
    let sl = if source_lang.is_empty() {
        "auto"
    } else {
        source_lang
    };
    let encoded = urlencoding::encode(text);
    let url = format!(
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl={}&tl={}&dt=t&q={}",
        sl, target_lang, encoded
    );

    let first_err = match client.get(&url).timeout(Duration::from_secs(4)).send().await {
        Ok(resp) if resp.status().is_success() => match resp.json::<Value>().await {
            Ok(body) => {
                let mut translated = String::new();
                if let Some(sentences) = body.get(0).and_then(|v| v.as_array()) {
                    for part in sentences {
                        if let Some(seg) = part.get(0).and_then(|v| v.as_str()) {
                            translated.push_str(seg);
                        }
                    }
                }
                if !translated.trim().is_empty() {
                    let detected_lang = body
                        .get(2)
                        .and_then(|v| v.as_str())
                        .unwrap_or(sl)
                        .to_string();
                    return Ok(TranslationResult {
                        source_text: text.to_string(),
                        translated_text: translated,
                        detected_lang,
                        target_lang: target_lang.to_string(),
                        engine: "google".to_string(),
                    });
                }
                "Google 翻译未返回有效文本".to_string()
            }
            Err(e) => format!("解析 Google 翻译响应失败: {e}"),
        },
        Ok(resp) => format!("Google 翻译返回状态码: {}", resp.status()),
        Err(e) => format!("Google 翻译请求失败: {e}"),
    };

    // 主端点限流（如 429）时切换 clients5 dict-chrome-ex 备用通道
    let backup_url = format!(
        "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl={}&tl={}&q={}",
        sl, target_lang, encoded
    );
    let backup_resp = client
        .get(&backup_url)
        .timeout(Duration::from_secs(4))
        .send()
        .await
        .map_err(|_| first_err.clone())?;
    if !backup_resp.status().is_success() {
        return Err(first_err);
    }
    let body: Value = backup_resp.json().await.map_err(|_| first_err.clone())?;

    let (translated, detected_lang) = if let Some(arr) = body.as_array() {
        if let Some(first) = arr.first() {
            if let Some(pair) = first.as_array() {
                let t = pair.first().and_then(|v| v.as_str()).unwrap_or("").to_string();
                let d = pair.get(1).and_then(|v| v.as_str()).unwrap_or(sl).to_string();
                (t, d)
            } else if let Some(s) = first.as_str() {
                (s.to_string(), sl.to_string())
            } else {
                (String::new(), sl.to_string())
            }
        } else {
            (String::new(), sl.to_string())
        }
    } else {
        (String::new(), sl.to_string())
    };

    if translated.trim().is_empty() {
        return Err(first_err);
    }

    Ok(TranslationResult {
        source_text: text.to_string(),
        translated_text: translated,
        detected_lang,
        target_lang: target_lang.to_string(),
        engine: "google".to_string(),
    })
}

async fn request_mymemory_once(
    text: &str,
    sl: &str,
    tl: &str,
) -> Result<(String, String), String> {
    let client = http_client()?;
    let pair = format!("{}|{}", sl, tl);
    let encoded = urlencoding::encode(text);
    let url = format!(
        "https://api.mymemory.translated.net/get?q={}&langpair={}",
        encoded,
        urlencoding::encode(&pair)
    );

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("MyMemory 请求失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("MyMemory 返回状态码: {}", resp.status()));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析 MyMemory 响应失败: {e}"))?;

    let translated = body
        .pointer("/responseData/translatedText")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    if translated.is_empty() || translated.to_uppercase().contains("PLEASE SELECT TWO DISTINCT LANGUAGES") {
        return Err("MyMemory 未返回有效文本".to_string());
    }

    let detected = body
        .pointer("/responseData/detectedLanguage")
        .and_then(|v| v.as_str())
        .unwrap_or(sl)
        .to_string();

    Ok((translated, detected))
}

/// MyMemory 免费翻译接口（免 Key，作为 Google 兜底或可选引擎；autodetect 失败时按字符集兜底重试）
async fn translate_mymemory(
    text: &str,
    source_lang: &str,
    target_lang: &str,
) -> Result<TranslationResult, String> {
    let normalized_src = normalize_lang_for_mymemory(if source_lang.is_empty() {
        "auto"
    } else {
        source_lang
    });
    let tl = normalize_lang_for_mymemory(target_lang);

    let result = match request_mymemory_once(text, normalized_src, tl).await {
        Ok(ok) => ok,
        Err(first_err) if normalized_src == "autodetect" => {
            let guessed = guess_script_lang(text, tl);
            if guessed == tl {
                return Err(first_err);
            }
            request_mymemory_once(text, guessed, tl)
                .await
                .map_err(|_| first_err)?
        }
        Err(err) => return Err(err),
    };

    Ok(TranslationResult {
        source_text: text.to_string(),
        translated_text: result.0,
        detected_lang: if result.1 == "autodetect" {
            source_lang.to_string()
        } else {
            result.1
        },
        target_lang: target_lang.to_string(),
        engine: "mymemory".to_string(),
    })
}

/// OpenAI 兼容文本翻译接口
async fn translate_openai_text(
    cfg: &AppConfig,
    text: &str,
    source_lang: &str,
    target_lang: &str,
) -> Result<TranslationResult, String> {
    if cfg.ocr_api_key.trim().is_empty() {
        return Err("未配置 API Key，请先在设置中填写 OpenAI 兼容 API Key".to_string());
    }

    let client = http_client()?;
    let base = cfg.ocr_base_url.trim_end_matches('/');
    let url = format!("{}/chat/completions", base);

    let system_prompt = format!(
        "你是一位专业翻译助手。请将用户输入从 {} 翻译为 {}。只输出译文，不要添加额外解释。",
        if source_lang == "auto" {
            "自动检测语言"
        } else {
            source_lang
        },
        target_lang
    );

    let payload = json!({
        "model": cfg.ocr_model,
        "temperature": 0.2,
        "messages": [
            { "role": "system", "content": system_prompt },
            { "role": "user", "content": text }
        ]
    });

    let resp = client
        .post(&url)
        .bearer_auth(cfg.ocr_api_key.trim())
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("OpenAI 兼容接口请求失败: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let detail = resp.text().await.unwrap_or_default();
        return Err(format!("接口返回错误 {status}: {detail}"));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析接口响应失败: {e}"))?;

    let translated = body
        .pointer("/choices/0/message/content")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    if translated.is_empty() {
        return Err("接口未返回译文内容".to_string());
    }

    Ok(TranslationResult {
        source_text: text.to_string(),
        translated_text: translated,
        detected_lang: source_lang.to_string(),
        target_lang: target_lang.to_string(),
        engine: "openai".to_string(),
    })
}

/// 统一文本翻译入口：根据配置选择引擎，Google 失败时自动兜底 MyMemory。
pub async fn translate_text(
    cfg: &AppConfig,
    text: &str,
    source_lang: &str,
    target_lang: &str,
    engine_override: Option<&str>,
) -> Result<TranslationResult, String> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err("待翻译文本为空".to_string());
    }

    let engine = engine_override.unwrap_or(cfg.text_engine.as_str());
    match engine {
        "edge" => match translate_edge(trimmed, source_lang, target_lang).await {
            Ok(res) => Ok(res),
            Err(edge_err) => translate_mymemory(trimmed, source_lang, target_lang)
                .await
                .map_err(|mm_err| format!("Edge 失败（{edge_err}），MyMemory 也失败（{mm_err}）")),
        },
        "mymemory" => match translate_mymemory(trimmed, source_lang, target_lang).await {
            Ok(res) => Ok(res),
            Err(mm_err) => translate_edge(trimmed, source_lang, target_lang)
                .await
                .map_err(|edge_err| format!("MyMemory 失败（{mm_err}），Edge 也失败（{edge_err}）")),
        },
        "openai" => translate_openai_text(cfg, trimmed, source_lang, target_lang).await,
        _ => match translate_google(trimmed, source_lang, target_lang).await {
            Ok(res) => Ok(res),
            Err(google_err) => match translate_edge(trimmed, source_lang, target_lang).await {
                Ok(res) => Ok(res),
                Err(edge_err) => translate_mymemory(trimmed, source_lang, target_lang)
                    .await
                    .map_err(|mm_err| {
                        format!(
                            "Google 失败（{google_err}），Edge 失败（{edge_err}），MyMemory 也失败（{mm_err}）"
                        )
                    }),
            },
        },
    }
}

/// 使用 OpenAI 兼容视觉大模型识别截图文字并直接翻译。
pub async fn ocr_and_translate_image(
    cfg: &AppConfig,
    image_base64: &str,
    target_lang: &str,
) -> Result<TranslationResult, String> {
    if cfg.ocr_api_key.trim().is_empty() {
        return Err(
            "截图 OCR 需要配置视觉大模型 API Key，请前往主界面“设置”中填写 Base URL、API Key 和 Model（如 gpt-4o-mini / qwen-vl-plus）。"
                .to_string(),
        );
    }

    let client = http_client()?;
    let base = cfg.ocr_base_url.trim_end_matches('/');
    let url = format!("{}/chat/completions", base);

    let prompt = format!(
        "请识别图片中的所有文字，并将其准确翻译为 {}。\n\
         请严格按以下 JSON 格式返回，不要包含 Markdown 代码块或任何多余文字：\n\
         {{\"sourceText\": \"识别出的原文\", \"translatedText\": \"翻译后的译文\", \"detectedLang\": \"原文语言代码如 en/ja/zh-CN\"}}",
        target_lang
    );

    let payload = json!({
        "model": cfg.ocr_model,
        "temperature": 0.1,
        "messages": [
            {
                "role": "user",
                "content": [
                    { "type": "text", "text": prompt },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": format!("data:image/png;base64,{}", image_base64)
                        }
                    }
                ]
            }
        ]
    });

    let resp = client
        .post(&url)
        .bearer_auth(cfg.ocr_api_key.trim())
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("视觉 OCR 请求失败: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let detail = resp.text().await.unwrap_or_default();
        return Err(format!("视觉 OCR 返回错误 {status}: {detail}"));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("解析视觉 OCR 响应失败: {e}"))?;

    let raw_content = body
        .pointer("/choices/0/message/content")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();

    if raw_content.is_empty() {
        return Err("视觉模型未返回内容".to_string());
    }

    // 去除可能存在的 ```json ... ``` 包裹
    let cleaned = raw_content
        .trim_start_matches("```json")
        .trim_start_matches("```")
        .trim_end_matches("```")
        .trim();

    if let Ok(parsed) = serde_json::from_str::<Value>(cleaned) {
        let source_text = parsed
            .get("sourceText")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let translated_text = parsed
            .get("translatedText")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let detected_lang = parsed
            .get("detectedLang")
            .and_then(|v| v.as_str())
            .unwrap_or("auto")
            .to_string();

        if !translated_text.is_empty() || !source_text.is_empty() {
            return Ok(TranslationResult {
                source_text,
                translated_text,
                detected_lang,
                target_lang: target_lang.to_string(),
                engine: format!("vision:{}", cfg.ocr_model),
            });
        }
    }

    // 如果模型未严格按 JSON 返回，则退回纯文本展示
    Ok(TranslationResult {
        source_text: "[截图识别结果]".to_string(),
        translated_text: cleaned.to_string(),
        detected_lang: "auto".to_string(),
        target_lang: target_lang.to_string(),
        engine: format!("vision:{}", cfg.ocr_model),
    })
}
