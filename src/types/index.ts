export type ThemeMode = "system" | "light" | "dark";
export type UiLangMode = "auto" | "zh-CN" | "en" | "ja" | "ko" | "es" | "fr";

export interface AppConfig {
  selectionShortcut: string;
  screenshotShortcut: string;
  sourceLang: string;
  targetLang: string;
  textEngine: "google" | "mymemory" | "openai";
  ocrBaseUrl: string;
  ocrApiKey: string;
  ocrModel: string;
  autoCopyResult: boolean;
  hidePopupOnBlur: boolean;
  selectionMode: "toolbar" | "popup";
  autoSelectionToolbar: boolean;
  theme: ThemeMode;
  autostart: boolean;
  autoCheckUpdate: boolean;
  ocrEngine: "offline" | "vision";
  ocrLang: string;
  uiLang: UiLangMode;
}

export interface OcrLanguage {
  tag: string;
  displayName: string;
}

export interface TranslationResult {
  sourceText: string;
  translatedText: string;
  detectedLang: string;
  targetLang: string;
  engine: string;
}

export interface HistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  engine: string;
  mode: "manual" | "selection" | "screenshot";
  createdAt: string;
}

export interface PopupPayload {
  mode: "selection" | "screenshot";
  sourceText: string;
  translatedText: string;
  detectedLang: string;
  targetLang: string;
  engine: string;
  loading: boolean;
  error: string | null;
}

export interface CapturedScreen {
  dataUrl: string;
  width: number;
  height: number;
}
