import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { RotateCcw } from "lucide-react";
import { formatShortcut } from "../utils/shortcuts";
import { useI18n } from "../i18n";

interface ShortcutRecorderProps {
  label: string;
  value: string;
  defaultValue: string;
  macOS: boolean;
  onChange: (next: string) => void;
}

const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta", "OS"]);

function eventKeyToToken(e: KeyboardEvent): string | null {
  const { code, key } = e;
  if (MODIFIER_KEYS.has(key)) return null;

  // 字母键：优先使用 code（避免 Alt/Option 组合键在 macOS 上输出特殊字符如 ∂ / ß）
  if (code.startsWith("Key") && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith("Digit") && code.length === 6) {
    return code.slice(5);
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key)) {
    return key.toUpperCase();
  }
  switch (code) {
    case "Space":
      return "Space";
    case "Enter":
      return "Enter";
    case "Tab":
      return "Tab";
    case "ArrowUp":
      return "Up";
    case "ArrowDown":
      return "Down";
    case "ArrowLeft":
      return "Left";
    case "ArrowRight":
      return "Right";
    case "Minus":
      return "-";
    case "Equal":
      return "=";
    case "BracketLeft":
      return "[";
    case "BracketRight":
      return "]";
    case "Semicolon":
      return ";";
    case "Quote":
      return "'";
    case "Comma":
      return ",";
    case "Period":
      return ".";
    case "Slash":
      return "/";
    case "Backquote":
      return "`";
    case "Backslash":
      return "\\";
    default:
      if (key.length === 1 && key.trim()) {
        return key.toUpperCase();
      }
      return null;
  }
}

export default function ShortcutRecorder({
  label,
  value,
  defaultValue,
  macOS,
  onChange,
}: ShortcutRecorderProps) {
  const { t } = useI18n();
  const [recording, setRecording] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!recording) return;

    // 录入期间临时暂停全部全局快捷键，避免触发划词/截图/剪贴板浮窗等冲突快捷键
    invoke("suspend_shortcuts_cmd").catch(() => {});

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setRecording(false);
        return;
      }

      if (
        (e.key === "Backspace" || e.key === "Delete") &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.shiftKey &&
        !e.metaKey
      ) {
        onChange("");
        setRecording(false);
        return;
      }

      const token = eventKeyToToken(e);
      if (!token) return;

      const mods: string[] = [];
      if (e.ctrlKey) mods.push("Ctrl");
      if (e.altKey) mods.push("Alt");
      if (e.shiftKey) mods.push("Shift");
      if (e.metaKey) mods.push("Super");

      // 全局快捷键要求至少包含一个修饰键或功能键 F1~F24，避免单字母占用打字
      const isFunctionKey = /^F([1-9]|1[0-9]|2[0-4])$/.test(token);
      if (mods.length === 0 && !isFunctionKey) {
        return;
      }

      onChange([...mods, token].join("+"));
      setRecording(false);
    };

    const handleOutsideClick = (e: MouseEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setRecording(false);
      }
    };

    const handleWindowBlur = () => {
      setRecording(false);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("blur", handleWindowBlur);
      invoke("resume_shortcuts_cmd").catch(() => {});
    };
  }, [recording, onChange]);

  const isModified = value !== defaultValue;
  const displayValue = value ? formatShortcut(value, macOS) : t("shortcut_unset");

  return (
    <div className="block">
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="text-xs font-medium text-slate-600 dark:text-neutral-400">
          {label}
        </span>
        {isModified && (
          <button
            type="button"
            onClick={() => {
              setRecording(false);
              onChange(defaultValue);
            }}
            title={t("shortcut_reset_one")}
            className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-white/10 dark:hover:text-indigo-300"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            {t("shortcut_reset_one")}
          </button>
        )}
      </div>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setRecording((prev) => !prev)}
        title={t("shortcut_record_hint")}
        className={`flex h-9 w-full items-center justify-center rounded-xl border px-3 font-mono text-xs tracking-wide transition ${
          recording
            ? "border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200"
            : value
            ? "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:hover:border-indigo-400/50"
            : "border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-indigo-300 dark:border-white/15 dark:bg-[#111113] dark:text-neutral-500"
        }`}
      >
        {recording ? t("shortcut_recording") : displayValue}
      </button>
    </div>
  );
}
