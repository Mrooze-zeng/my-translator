export interface LanguageOption {
  code: string;
  label: string;
}

export const SOURCE_LANGUAGES: LanguageOption[] = [
  { code: "auto", label: "Auto / 自动检测" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" },
  { code: "en", label: "English" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "es", label: "Español" },
  { code: "ru", label: "Русский" },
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
  return code || "Auto";
}

export function getEngineLabel(engine: string): string {
  if (engine === "google") return "Google Free";
  if (engine === "edge") return "Edge Free";
  if (engine === "mymemory") return "MyMemory Free";
  if (engine === "openai") return "OpenAI API";
  if (engine.startsWith("offline-ocr+")) {
    return `Offline OCR · ${getEngineLabel(engine.slice(12))}`;
  }
  if (engine.startsWith("vision:")) return `Vision OCR · ${engine.slice(7)}`;
  return engine;
}
