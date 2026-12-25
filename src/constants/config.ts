import { AppConfig } from "../types";

export const DEFAULT_CONFIG: AppConfig = {
  selectionShortcut: "Alt+D",
  screenshotShortcut: "Alt+S",
  clipboardShortcut: "Alt+V",
  sourceLang: "auto",
  targetLang: "zh-CN",
  textEngine: "google",
  ocrBaseUrl: "https://api.openai.com/v1",
  ocrApiKey: "",
  ocrModel: "gpt-4o-mini",
  autoCopyResult: false,
  hidePopupOnBlur: true,
  selectionMode: "toolbar",
  autoSelectionToolbar: true,
  theme: "system",
  autostart: false,
  autoCheckUpdate: true,
  ocrEngine: "offline",
  ocrLang: "auto",
  uiLang: "auto",
  enableClipboardHistory: true,
};

export const OCR_PRESETS = [
  {
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    name: "通义千问 Qwen-VL",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-vl-plus",
  },
  {
    name: "硅基流动",
    baseUrl: "https://api.siliconflow.cn/v1",
    model: "Qwen/Qwen2.5-VL-7B-Instruct",
  },
  {
    name: "Ollama 本地",
    baseUrl: "http://localhost:11434/v1",
    model: "llava",
  },
];
