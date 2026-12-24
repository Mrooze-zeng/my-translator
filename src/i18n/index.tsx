import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AppConfig, UiLangMode } from "../types";

export type ResolvedLang = "zh-CN" | "en" | "ja" | "ko" | "es" | "fr";

const UI_LANG_CACHE_KEY = "light-translator-ui-lang";

export const UI_LANGUAGE_OPTIONS: { value: UiLangMode; label: string }[] = [
  { value: "auto", label: "Auto / 跟随系统" },
  { value: "zh-CN", label: "简体中文" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語" },
  { value: "ko", label: "한국어" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
];

type Dict = Record<string, string>;

const zhCN: Dict = {
  brand_name: "轻译",
  brand_sub: "Light Translator",
  nav_translate: "文本翻译",
  nav_history: "历史记录",
  nav_settings: "偏好设置",
  nav_about: "关于 / 反馈",
  btn_screenshot: "截图 / 标注",
  btn_selection: "划词翻译",
  btn_issue: "提交 Issue / 反馈问题",
  tray_hint: "关闭窗口将最小化至系统托盘，全局快捷键持续可用。",
  swap_lang: "互换语言",
  btn_translate: "立即翻译",
  translating: "正在翻译中…",
  label_source: "原文",
  detected_prefix: "检测到",
  speak_source: "朗读原文",
  speak_result: "朗读译文",
  clear: "清空",
  copy: "复制",
  copied: "已复制",
  placeholder_source: "在此输入或粘贴需要翻译的文本，按 Ctrl + Enter 快速翻译…",
  label_result: "译文",
  placeholder_result: "翻译结果将显示在这里",
  chars_count: "{count} 字符",
  hint_ctrl_enter: "Ctrl + Enter 翻译",
  engine_google_fallback: "Google 免费（自动兜底）",
  engine_google: "Google 免费",
  engine_mymemory: "MyMemory 免费",
  engine_openai: "OpenAI 兼容接口",
  engine_openai_short: "OpenAI 兼容",
  ocr_status_offline: "本地离线 OCR 已就绪",
  ocr_status_vision_ok: "视觉 OCR 已就绪",
  ocr_status_vision_no_key: "未配置视觉 OCR Key",
  history_title: "历史记录",
  history_clear: "清空记录",
  history_search: "搜索历史原文或译文…",
  history_empty: "暂无符合条件的翻译记录",
  history_mode_selection: "划词",
  history_mode_screenshot: "截图",
  history_mode_manual: "手动",
  history_copy_result: "复制译文",
  history_delete: "删除",
  settings_appearance_title: "外观与系统",
  mac_permissions_title: "macOS 系统权限",
  mac_permissions_desc: "截图和划词功能需要在系统设置中分别启用以下权限。开启后如功能仍未生效，请重启轻译。",
  mac_permission_screen_title: "屏幕录制",
  mac_permission_screen_desc: "允许轻译截取屏幕内容，用于截图翻译。",
  mac_permission_accessibility_title: "辅助功能",
  mac_permission_accessibility_desc: "允许轻译读取其他应用中选中的文本，用于划词翻译。",
  mac_permission_open_settings: "前往系统设置",
  mac_permission_missing: "轻译尚未获得辅助功能权限。请在系统设置中允许轻译，然后重启应用。",
  mac_screen_permission_missing: "轻译尚未获得屏幕录制权限（否则只能截取应用本身）。请在系统设置中允许轻译；若更新后开关已开启，请先关闭再重新开启（或移除后重新添加），然后重启应用。",
  ui_lang_title: "界面语言",
  ui_lang_desc: "支持 6 种语言及跟随系统自动切换，多窗口实时同步。",
  theme_title: "界面主题",
  theme_system: "跟随系统",
  theme_light: "浅色模式",
  theme_dark: "深色模式",
  autostart_label: "开机自动启动 轻译（Light Translator）",
  update_title: "软件更新",
  update_subtitle: "当前版本 v{version} · 支持签名校验在线更新",
  update_to_ver: "更新至 v{version}",
  update_check: "检查更新",
  update_checking: "检查中…",
  update_auto_check: "自动不定时检测新版本并弹窗提醒（关闭后同版本不再打扰）",
  shortcuts_title: "全局快捷键",
  shortcuts_desc: "支持组合键格式，例如 Alt+D、Ctrl+Shift+S、Alt+Q",
  shortcuts_desc_mac: "macOS 快捷键使用 ⌃ Control、⌥ Option、⇧ Shift、⌘ Command 符号显示；例如 ⌥ + D。也可输入 Alt+D。",
  shortcut_selection: "划词翻译快捷键",
  shortcut_screenshot: "截图翻译快捷键",
  prefs_title: "默认翻译偏好",
  pref_default_engine: "默认文本引擎",
  pref_source_lang: "默认源语言",
  pref_target_lang: "默认目标语言",
  pref_selection_behavior: "划词触发行为",
  pref_mode_toolbar_title: "弹出动作条（翻译 / 复制）",
  pref_mode_toolbar_desc: "在鼠标上方显示深色胶囊条，按需选择",
  pref_mode_popup_title: "直接弹出翻译结果",
  pref_mode_popup_desc: "跳过动作条，立即翻译并展示结果卡片",
  pref_auto_toolbar: "鼠标划词松开 / 双击选词后自动弹出悬浮动作条（免快捷键）",
  pref_auto_copy: "翻译完成后自动复制译文到剪贴板",
  pref_hide_blur: "划词悬浮窗失去焦点时自动隐藏（未钉住状态）",
  ocr_title: "截图 OCR 识别方案",
  ocr_desc: "默认使用 Windows 系统自带离线 OCR，免 Key 即开即用；也可切换为 OpenAI 兼容视觉大模型。",
  ocr_offline_title: "Windows 本地离线 OCR（推荐）",
  ocr_offline_desc: "系统自带、离线免 Key、识别后走默认翻译引擎",
  ocr_vision_title: "视觉大模型 OCR（API）",
  ocr_vision_desc: "OpenAI 兼容多模态接口，适合复杂排版",
  ocr_model_name: "视觉模型名称",
  ocr_installed_lang: "离线 OCR 识别语言（系统已安装 {count} 个）",
  ocr_lang_auto: "自动（优先匹配默认源语言 / 系统语言）",
  ocr_refresh: "刷新列表",
  ocr_install_more: "安装更多语言包",
  ocr_offline_note: "Windows 离线 OCR 仅能识别系统已安装的语言包。点击「安装更多语言包」可添加日 / 韩 / 英 / 法 / 德 / 西等离线识别支持；如需多语言混排或超高准确率，可切换上方「视觉大模型 OCR（API）」。",
  save_settings: "保存设置",
  saved_notice: "已保存",
  about_desc: "一款轻量、安静的桌面划词、截图编辑打码与离线 OCR 翻译软件。不抢输入框焦点，剪贴板零哨兵保护，支持签名校验在线热更新。",
  about_issue_title: "提交 GitHub Issue",
  about_issue_desc: "反馈 Bug 或提出新功能建议",
  about_repo_title: "GitHub 仓库",
  about_repo_desc: "查看源码与 Star 支持",
  about_site_title: "产品官网",
  about_site_desc: "使用指南、海报与版本动态",
  about_update_title: "检查更新",
  about_update_desc: "获取最新签名热更新版本",
  update_found: "发现新版本 v{version}",
  update_current: "当前版本 v{version} · 已通过签名校验准备就绪",
  update_default_body: "优化使用体验并修复已知问题，建议升级至最新版本。",
  update_later: "稍后提醒（本版本不再弹出）",
  update_now: "立即更新并重启",
  update_downloading: "下载更新中…",
  update_dismiss_tip: "本版本不再提醒",
  toolbar_translate: "翻译选中文本",
  toolbar_copy: "复制选中文本",
  toolbar_copied: "已复制",
  toolbar_paste: "粘贴剪贴板",
  popup_retranslate: "重新翻译 (Ctrl+Enter)",
  popup_ocr_loading: "正在识别截图文字并翻译…",
  popup_loading: "正在翻译…",
  popup_empty: "暂无结果",
  popup_retry_engine: "切换引擎重试",
  ss_tip: "拖动鼠标框选区域（支持移动选区、绘图、打码、翻译、复制与保存）· 右键或 Esc 取消",
  ss_too_small: "选区面积过小，请拖动选取更大的区域（至少 24 × 24 像素）",
  ss_move_tip: "按住拖动可移动选区位置",
  ss_reselect: "重选",
  ss_reselect_tip: "重新选取并重置画板",
  ss_translate: "翻译",
  ss_copy: "复制",
  ss_save: "保存",
};

const en: Dict = {
  brand_name: "Light Translator",
  brand_sub: "轻译",
  nav_translate: "Translate",
  nav_history: "History",
  nav_settings: "Settings",
  nav_about: "About & Feedback",
  btn_screenshot: "Screenshot",
  btn_selection: "Selection",
  btn_issue: "Report Issue",
  tray_hint: "Closing minimizes to system tray; global hotkeys stay active.",
  swap_lang: "Swap languages",
  btn_translate: "Translate",
  translating: "Translating…",
  label_source: "Source",
  detected_prefix: "Detected",
  speak_source: "Read source aloud",
  speak_result: "Read translation aloud",
  clear: "Clear",
  copy: "Copy",
  copied: "Copied",
  placeholder_source: "Enter or paste text here. Press Ctrl + Enter to translate…",
  label_result: "Translation",
  placeholder_result: "Translation will appear here",
  chars_count: "{count} chars",
  hint_ctrl_enter: "Ctrl + Enter",
  engine_google_fallback: "Google Free (Auto Fallback)",
  engine_google: "Google Free",
  engine_mymemory: "MyMemory Free",
  engine_openai: "OpenAI Compatible",
  engine_openai_short: "OpenAI API",
  ocr_status_offline: "Offline OCR ready",
  ocr_status_vision_ok: "Vision OCR ready",
  ocr_status_vision_no_key: "Vision OCR API key missing",
  history_title: "History",
  history_clear: "Clear All",
  history_search: "Search source or translation…",
  history_empty: "No matching history items",
  history_mode_selection: "Select",
  history_mode_screenshot: "OCR",
  history_mode_manual: "Manual",
  history_copy_result: "Copy translation",
  history_delete: "Delete",
  settings_appearance_title: "Appearance & System",
  mac_permissions_title: "macOS Permissions",
  mac_permissions_desc: "Enable these permissions in System Settings for screenshot and selection translation. Restart Light Translator if a feature still does not work after enabling access.",
  mac_permission_screen_title: "Screen Recording",
  mac_permission_screen_desc: "Allows Light Translator to capture the screen for screenshot translation.",
  mac_permission_accessibility_title: "Accessibility",
  mac_permission_accessibility_desc: "Allows Light Translator to read selected text in other apps for selection translation.",
  mac_permission_open_settings: "Open System Settings",
  mac_permission_missing: "Light Translator needs Accessibility access. Enable it in System Settings, then restart the app.",
  mac_screen_permission_missing: "Light Translator needs Screen Recording access (otherwise macOS only captures this app). Enable it in System Settings; if it is already enabled after an update, toggle it off and back on (or remove and re-add it), then restart the app.",
  ui_lang_title: "Interface Language",
  ui_lang_desc: "Supports 6 languages or follow system, synced live across windows.",
  theme_title: "Theme",
  theme_system: "System",
  theme_light: "Light",
  theme_dark: "Dark",
  autostart_label: "Launch Light Translator on startup",
  update_title: "Software Update",
  update_subtitle: "Current v{version} · Signed online auto-updates",
  update_to_ver: "Update to v{version}",
  update_check: "Check Updates",
  update_checking: "Checking…",
  update_auto_check: "Periodically check updates in background (silence dismissed version)",
  shortcuts_title: "Global Shortcuts",
  shortcuts_desc: "Format examples: Alt+D, Ctrl+Shift+S, Alt+Q",
  shortcuts_desc_mac: "macOS shortcuts use ⌃ Control, ⌥ Option, ⇧ Shift, and ⌘ Command symbols, for example ⌥ + D. You can also enter Alt+D.",
  shortcut_selection: "Selection Translate Shortcut",
  shortcut_screenshot: "Screenshot Translate Shortcut",
  prefs_title: "Default Translation Preferences",
  pref_default_engine: "Default Engine",
  pref_source_lang: "Default Source",
  pref_target_lang: "Default Target",
  pref_selection_behavior: "Selection Trigger Behavior",
  pref_mode_toolbar_title: "Show action pill (Translate / Copy)",
  pref_mode_toolbar_desc: "Floating compact pill above cursor without stealing focus",
  pref_mode_popup_title: "Show translation card directly",
  pref_mode_popup_desc: "Skip pill and translate immediately into popup card",
  pref_auto_toolbar: "Auto-show floating toolbar on mouse selection / double-click",
  pref_auto_copy: "Auto-copy translation to clipboard",
  pref_hide_blur: "Auto-hide popup when unfocused (when unpinned)",
  ocr_title: "Screenshot OCR Engine",
  ocr_desc: "Uses native Windows offline OCR by default (no key required), or switch to OpenAI-compatible vision LLMs.",
  ocr_offline_title: "Windows Offline OCR (Recommended)",
  ocr_offline_desc: "Built-in, offline, no API key needed",
  ocr_vision_title: "Vision LLM OCR (API)",
  ocr_vision_desc: "OpenAI-compatible multimodal API for complex layouts",
  ocr_model_name: "Vision Model Name",
  ocr_installed_lang: "Offline OCR Language ({count} installed)",
  ocr_lang_auto: "Auto (match default source / system language)",
  ocr_refresh: "Refresh",
  ocr_install_more: "Install Language Packs",
  ocr_offline_note: "Windows offline OCR only recognizes installed system language packs. Click \"Install Language Packs\" to add more languages, or switch to Vision LLM OCR above.",
  save_settings: "Save Settings",
  saved_notice: "Saved",
  about_desc: "A lightweight, quiet desktop translator with screenshot annotation, mosaic blur, offline OCR, non-focus-stealing toolbar, and signed auto-updates.",
  about_issue_title: "Submit GitHub Issue",
  about_issue_desc: "Report bugs or request features",
  about_repo_title: "GitHub Repository",
  about_repo_desc: "View source code & star us",
  about_site_title: "Official Website",
  about_site_desc: "Guides, poster & latest releases",
  about_update_title: "Check for Updates",
  about_update_desc: "Get the latest signed release",
  update_found: "New version v{version} available",
  update_current: "Current v{version} · Verified signature ready",
  update_default_body: "Performance improvements and bug fixes. Recommended update.",
  update_later: "Later (skip this version)",
  update_now: "Update & Restart",
  update_downloading: "Downloading…",
  update_dismiss_tip: "Don't remind for this version",
  toolbar_translate: "Translate selection",
  toolbar_copy: "Copy selection",
  toolbar_copied: "Copied",
  toolbar_paste: "Paste clipboard",
  popup_retranslate: "Retranslate (Ctrl+Enter)",
  popup_ocr_loading: "Recognizing screenshot text & translating…",
  popup_loading: "Translating…",
  popup_empty: "No result",
  popup_retry_engine: "Switch engine & retry",
  ss_tip: "Drag to select region (move, draw, mosaic, OCR, copy & save) · Right-click or Esc to cancel",
  ss_too_small: "Selection is too small. Please drag a larger area (at least 24 × 24 px).",
  ss_move_tip: "Drag to move selection",
  ss_reselect: "Reselect",
  ss_reselect_tip: "Reselect and reset canvas",
  ss_translate: "Translate",
  ss_copy: "Copy",
  ss_save: "Save",
};

const ja: Dict = {
  ...en,
  brand_name: "Light Translator",
  brand_sub: "軽訳 · 轻译",
  nav_translate: "テキスト翻訳",
  nav_history: "履歴",
  nav_settings: "設定",
  nav_about: "概要 / フィードバック",
  btn_screenshot: "スクショ / 注釈",
  btn_selection: "選択翻訳",
  btn_issue: "Issue を送信",
  tray_hint: "ウィンドウを閉じてもトレイに常駐し、ホットキーは有効のままです。",
  swap_lang: "言語を入れ替え",
  btn_translate: "翻訳する",
  translating: "翻訳中…",
  label_source: "原文",
  detected_prefix: "検出",
  clear: "クリア",
  copy: "コピー",
  copied: "コピーしました",
  placeholder_source: "翻訳するテキストを入力または貼り付け（Ctrl + Enter）…",
  label_result: "訳文",
  placeholder_result: "翻訳結果がここに表示されます",
  history_clear: "すべて削除",
  history_search: "原文または訳文を検索…",
  history_empty: "一致する履歴がありません",
  history_mode_selection: "選択",
  history_mode_screenshot: "OCR",
  history_mode_manual: "手動",
  settings_appearance_title: "外観とシステム",
  mac_permissions_title: "macOS のアクセス権",
  mac_permissions_desc: "スクリーンショット翻訳と選択翻訳には、システム設定で以下の権限を有効にしてください。反映されない場合は Light Translator を再起動してください。",
  mac_permission_screen_title: "画面収録",
  mac_permission_screen_desc: "スクリーンショット翻訳のために画面の撮影を許可します。",
  mac_permission_accessibility_title: "アクセシビリティ",
  mac_permission_accessibility_desc: "選択翻訳のために他のアプリで選択されたテキストの読み取りを許可します。",
  mac_permission_open_settings: "システム設定を開く",
  mac_screen_permission_missing: "画面収録の権限がありません（このままではアプリ自身のみ撮影されます）。システム設定で許可し、更新後すでにオンの場合は一度オフ→オンにしてアプリを再起動してください。",
  ui_lang_title: "表示言語",
  ui_lang_desc: "6言語とシステム追従に対応し、全ウィンドウに即時反映されます。",
  theme_title: "テーマ",
  theme_system: "システム",
  theme_light: "ライト",
  theme_dark: "ダーク",
  autostart_label: "OS 起動時に Light Translator を自動起動",
  update_title: "ソフトウェア更新",
  update_check: "更新を確認",
  update_checking: "確認中…",
  update_auto_check: "バックグラウンドで不定期に更新を確認して通知",
  shortcuts_title: "グローバルショートカット",
  shortcut_selection: "選択翻訳ショートカット",
  shortcut_screenshot: "スクショ翻訳ショートカット",
  prefs_title: "デフォルト翻訳設定",
  pref_default_engine: "デフォルトエンジン",
  pref_source_lang: "元の言語",
  pref_target_lang: "翻訳先言語",
  ocr_title: "スクショ OCR 方式",
  ocr_refresh: "更新",
  ocr_install_more: "言語パックを追加",
  save_settings: "設定を保存",
  saved_notice: "保存しました",
  popup_retranslate: "再翻訳 (Ctrl+Enter)",
  popup_ocr_loading: "画像を認識して翻訳中…",
  popup_loading: "翻訳中…",
  popup_empty: "結果なし",
  popup_retry_engine: "エンジンを切り替えて再試行",
  update_found: "新バージョン v{version} が利用可能",
  update_later: "後で（このバージョンは通知しない）",
  update_now: "今すぐ更新して再起動",
  update_downloading: "ダウンロード中…",
  toolbar_translate: "選択テキストを翻訳",
  toolbar_copy: "コピー",
  toolbar_copied: "コピーしました",
  toolbar_paste: "貼り付け",
  ss_tip: "ドラッグして領域を選択（移動・描画・モザイク・翻訳・保存）· 右クリック/Esc でキャンセル",
  ss_too_small: "選択範囲が小さすぎます（24 × 24 px 以上で選択してください）",
  ss_reselect: "再選択",
  ss_translate: "翻訳",
  ss_copy: "コピー",
  ss_save: "保存",
};

const ko: Dict = {
  ...en,
  brand_name: "Light Translator",
  brand_sub: "경역 · 轻译",
  nav_translate: "텍스트 번역",
  nav_history: "기록",
  nav_settings: "설정",
  nav_about: "정보 / 피드백",
  btn_screenshot: "스크린샷 / 편집",
  btn_selection: "선택 번역",
  btn_issue: "Issue 제출",
  tray_hint: "창을 닫으면 트레이로 최소화되며 단축키는 계속 작동합니다.",
  swap_lang: "언어 전환",
  btn_translate: "번역하기",
  translating: "번역 중…",
  label_source: "원문",
  clear: "지우기",
  copy: "복사",
  copied: "복사됨",
  placeholder_source: "번역할 텍스트를 입력하거나 붙여넣기 (Ctrl + Enter)…",
  label_result: "번역문",
  placeholder_result: "번역 결과가 여기에 표시됩니다",
  history_clear: "전체 삭제",
  history_search: "원문 또는 번역 검색…",
  history_empty: "일치하는 기록이 없습니다",
  settings_appearance_title: "외관 및 시스템",
  mac_permissions_title: "macOS 권한",
  mac_permissions_desc: "스크린샷 및 선택 번역을 사용하려면 시스템 설정에서 아래 권한을 켜세요. 적용되지 않으면 Light Translator를 재시작하세요.",
  mac_permission_screen_title: "화면 기록",
  mac_permission_screen_desc: "스크린샷 번역을 위해 화면 캡처를 허용합니다.",
  mac_permission_accessibility_title: "손쉬운 사용",
  mac_permission_accessibility_desc: "선택 번역을 위해 다른 앱에서 선택한 텍스트를 읽도록 허용합니다.",
  mac_permission_open_settings: "시스템 설정 열기",
  mac_screen_permission_missing: "화면 기록 권한이 없습니다(그렇지 않으면 이 앱만 캡처됩니다). 시스템 설정에서 허용하고, 업데이트 후 이미 켜져 있다면 껐다 다시 켠 뒤 앱을 재시작하세요.",
  ui_lang_title: "인터페이스 언어",
  ui_lang_desc: "6개 언어 및 시스템 자동 감지를 지원하며 모든 창에 즉시 적용됩니다.",
  theme_title: "테마",
  theme_system: "시스템",
  theme_light: "라이트",
  theme_dark: "다크",
  autostart_label: "시작 시 Light Translator 자동 실행",
  update_title: "소프트웨어 업데이트",
  update_check: "업데이트 확인",
  update_checking: "확인 중…",
  update_auto_check: "백그라운드에서 주기적으로 업데이트 확인 및 알림",
  shortcuts_title: "전역 단축키",
  prefs_title: "기본 번역 설정",
  ocr_title: "스크린샷 OCR 방식",
  ocr_refresh: "새로고침",
  ocr_install_more: "언어 팩 설치",
  save_settings: "설정 저장",
  saved_notice: "저장됨",
  popup_loading: "번역 중…",
  popup_empty: "결과 없음",
  popup_retry_engine: "다른 엔진으로 재시도",
  update_found: "새 버전 v{version} 출시",
  update_later: "나중에 (이 버전 알림 끄기)",
  update_now: "업데이트 및 재시작",
  update_downloading: "다운로드 중…",
  ss_too_small: "선택 영역이 너무 작습니다 (최소 24 × 24 px).",
  ss_reselect: "다시 선택",
  ss_translate: "번역",
  ss_copy: "복사",
  ss_save: "저장",
};

const es: Dict = {
  ...en,
  nav_translate: "Traducir",
  nav_history: "Historial",
  nav_settings: "Ajustes",
  nav_about: "Acerca de",
  btn_screenshot: "Captura / Editar",
  btn_selection: "Traducir selección",
  btn_issue: "Reportar problema",
  btn_translate: "Traducir",
  translating: "Traduciendo…",
  label_source: "Origen",
  label_result: "Traducción",
  clear: "Limpiar",
  copy: "Copiar",
  copied: "Copiado",
  settings_appearance_title: "Apariencia y sistema",
  mac_permissions_title: "Permisos de macOS",
  mac_permissions_desc: "Activa estos permisos en Ajustes del Sistema para traducir capturas y selecciones. Reinicia Light Translator si alguna función no se activa.",
  mac_permission_screen_title: "Grabación de pantalla",
  mac_permission_screen_desc: "Permite capturar la pantalla para traducir capturas.",
  mac_permission_accessibility_title: "Accesibilidad",
  mac_permission_accessibility_desc: "Permite leer el texto seleccionado en otras apps para traducirlo.",
  mac_permission_open_settings: "Abrir Ajustes del Sistema",
  mac_screen_permission_missing: "Falta el permiso de Grabación de pantalla (de lo contrario macOS solo captura esta app). Actívalo en Ajustes del Sistema; si ya está activado tras actualizar, desactívalo y vuélvelo a activar y reinicia la app.",
  ui_lang_title: "Idioma de interfaz",
  theme_title: "Tema",
  theme_system: "Sistema",
  theme_light: "Claro",
  theme_dark: "Oscuro",
  shortcuts_title: "Atajos globales",
  prefs_title: "Preferencias de traducción",
  ocr_title: "Motor OCR de captura",
  ocr_refresh: "Actualizar",
  ocr_install_more: "Instalar idiomas",
  save_settings: "Guardar",
  saved_notice: "Guardado",
  update_found: "Nueva versión v{version}",
  update_later: "Más tarde (omitir versión)",
  update_now: "Actualizar y reiniciar",
  ss_too_small: "Selección demasiado pequeña (mínimo 24 × 24 px).",
  ss_reselect: "Reseleccionar",
  ss_translate: "Traducir",
  ss_copy: "Copiar",
  ss_save: "Guardar",
};

const fr: Dict = {
  ...en,
  nav_translate: "Traduire",
  nav_history: "Historique",
  nav_settings: "Paramètres",
  nav_about: "À propos",
  btn_screenshot: "Capture / Éditer",
  btn_selection: "Traduire sélection",
  btn_issue: "Signaler un bug",
  btn_translate: "Traduire",
  translating: "Traduction…",
  label_source: "Source",
  label_result: "Traduction",
  clear: "Effacer",
  copy: "Copier",
  copied: "Copié",
  settings_appearance_title: "Apparence et système",
  mac_permissions_title: "Autorisations macOS",
  mac_permissions_desc: "Activez ces autorisations dans Réglages Système pour traduire les captures et les sélections. Redémarrez Light Translator si une fonction reste inactive.",
  mac_permission_screen_title: "Enregistrement de l’écran",
  mac_permission_screen_desc: "Autorise la capture de l’écran pour traduire les captures.",
  mac_permission_accessibility_title: "Accessibilité",
  mac_permission_accessibility_desc: "Autorise la lecture du texte sélectionné dans d’autres apps pour le traduire.",
  mac_permission_open_settings: "Ouvrir Réglages Système",
  mac_screen_permission_missing: "L’autorisation Enregistrement de l’écran est requise (sinon macOS ne capture que cette app). Activez-la dans Réglages Système ; si elle est déjà activée après une mise à jour, désactivez-la puis réactivez-la et redémarrez l’app.",
  ui_lang_title: "Langue de l’interface",
  theme_title: "Thème",
  theme_system: "Système",
  theme_light: "Clair",
  theme_dark: "Sombre",
  shortcuts_title: "Raccourcis globaux",
  prefs_title: "Préférences de traduction",
  ocr_title: "Moteur OCR de capture",
  ocr_refresh: "Actualiser",
  ocr_install_more: "Installer des langues",
  save_settings: "Enregistrer",
  saved_notice: "Enregistré",
  update_found: "Nouvelle version v{version}",
  update_later: "Plus tard (ignorer cette version)",
  update_now: "Mettre à jour",
  ss_too_small: "Zone trop petite (minimum 24 × 24 px).",
  ss_reselect: "Resélectionner",
  ss_translate: "Traduire",
  ss_copy: "Copier",
  ss_save: "Enregistrer",
};

const DICTS: Record<ResolvedLang, Dict> = {
  "zh-CN": zhCN,
  en,
  ja,
  ko,
  es,
  fr,
};

export function resolveUiLang(mode: UiLangMode): ResolvedLang {
  if (mode !== "auto") return mode;
  const raw =
    typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "zh-cn";
  if (raw.startsWith("zh")) return "zh-CN";
  if (raw.startsWith("ja")) return "ja";
  if (raw.startsWith("ko")) return "ko";
  if (raw.startsWith("es")) return "es";
  if (raw.startsWith("fr")) return "fr";
  return "en";
}

interface I18nContextValue {
  uiLang: UiLangMode;
  resolvedLang: ResolvedLang;
  setUiLang: (mode: UiLangMode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  uiLang: "auto",
  resolvedLang: "zh-CN",
  setUiLang: () => {},
  t: (key) => zhCN[key] || key,
});

function readCachedUiLang(): UiLangMode {
  try {
    const val = localStorage.getItem(UI_LANG_CACHE_KEY) as UiLangMode | null;
    if (
      val === "auto" ||
      val === "zh-CN" ||
      val === "en" ||
      val === "ja" ||
      val === "ko" ||
      val === "es" ||
      val === "fr"
    ) {
      return val;
    }
  } catch {
    // noop
  }
  return "auto";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [uiLang, setUiLangState] = useState<UiLangMode>(readCachedUiLang);

  const setUiLang = useCallback((mode: UiLangMode) => {
    setUiLangState(mode);
    try {
      localStorage.setItem(UI_LANG_CACHE_KEY, mode);
    } catch {
      // noop
    }
  }, []);

  useEffect(() => {
    invoke<AppConfig>("get_config")
      .then((cfg) => {
        if (cfg.uiLang) {
          setUiLang(cfg.uiLang);
        }
      })
      .catch(() => {});

    let unlisten: (() => void) | undefined;
    listen<AppConfig>("config-updated", (event) => {
      if (event.payload.uiLang) {
        setUiLang(event.payload.uiLang);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [setUiLang]);

  const resolvedLang = useMemo(() => resolveUiLang(uiLang), [uiLang]);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let text = DICTS[resolvedLang]?.[key] ?? zhCN[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [resolvedLang]
  );

  const value = useMemo(
    () => ({ uiLang, resolvedLang, setUiLang, t }),
    [uiLang, resolvedLang, setUiLang, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
