use chrono::Local;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use uuid::Uuid;

const MAX_HISTORY_ITEMS: usize = 100;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    pub id: String,
    pub source_text: String,
    pub translated_text: String,
    pub source_lang: String,
    pub target_lang: String,
    pub engine: String,
    pub mode: String, // "manual" | "selection" | "screenshot"
    pub created_at: String,
}

fn history_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取数据目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建数据目录: {e}"))?;
    Ok(dir.join("history.json"))
}

pub fn load_history(app: &AppHandle) -> Vec<HistoryItem> {
    let Ok(path) = history_path(app) else {
        return Vec::new();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };
    serde_json::from_str::<Vec<HistoryItem>>(&raw).unwrap_or_default()
}

pub fn save_history(app: &AppHandle, items: &[HistoryItem]) -> Result<(), String> {
    let path = history_path(app)?;
    let content =
        serde_json::to_string_pretty(items).map_err(|e| format!("序列化历史记录失败: {e}"))?;
    fs::write(path, content).map_err(|e| format!("写入历史记录失败: {e}"))?;
    Ok(())
}

pub fn append_history(
    app: &AppHandle,
    source_text: String,
    translated_text: String,
    source_lang: String,
    target_lang: String,
    engine: String,
    mode: &str,
) -> Result<HistoryItem, String> {
    let mut items = load_history(app);
    let item = HistoryItem {
        id: Uuid::new_v4().to_string(),
        source_text,
        translated_text,
        source_lang,
        target_lang,
        engine,
        mode: mode.to_string(),
        created_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
    };
    items.insert(0, item.clone());
    if items.len() > MAX_HISTORY_ITEMS {
        items.truncate(MAX_HISTORY_ITEMS);
    }
    save_history(app, &items)?;
    Ok(item)
}

pub fn delete_history_item(app: &AppHandle, id: &str) -> Result<Vec<HistoryItem>, String> {
    let mut items = load_history(app);
    items.retain(|item| item.id != id);
    save_history(app, &items)?;
    Ok(items)
}

pub fn clear_history(app: &AppHandle) -> Result<(), String> {
    save_history(app, &[])
}
