export interface LanguageOption {
  code: string;
  label: string;
}

export const SOURCE_LANGUAGES: LanguageOption[] = [
  { code: "auto", label: "自动检测" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁体中文" },
  { code: "en", label: "英语" },
  { code: "ja", label: "日语" },
  { code: "ko", label: "韩语" },
  { code: "fr", label: "法语" },
  { code: "de", label: "德语" },
  { code: "es", label: "西班牙语" },
  { code: "ru", label: "俄语" },
];

export const TARGET_LANGUAGES: LanguageOption[] = SOURCE_LANGUAGES.filter(
  (item) => item.code !== "auto"
);

export function getLanguageLabel(code: string): string {
  const found = SOURCE_LANGUAGES.find(
    (item) => item.code.toLowerCase() === code.toLowerCase()
  );
  if (found) return found.label;
  if (code.toLowerCase().startsWith("zh")) return "中文";
  return code || "未知";
}

export function getEngineLabel(engine: string): string {
  if (engine === "google") return "Google 免费";
  if (engine === "mymemory") return "MyMemory 免费";
  if (engine === "openai") return "OpenAI 兼容";
  if (engine.startsWith("offline-ocr+")) {
    return `离线 OCR · ${getEngineLabel(engine.slice(12))}`;
  }
  if (engine.startsWith("vision:")) return `视觉 OCR · ${engine.slice(7)}`;
  return engine;
}
