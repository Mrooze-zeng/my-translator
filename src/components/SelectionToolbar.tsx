import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, Clipboard, Copy, Languages } from "lucide-react";
import { useI18n } from "../i18n";

export default function SelectionToolbar() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        invoke("hide_toolbar_cmd").catch(() => {});
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleTranslate = () => {
    setCopied(false);
    invoke("toolbar_translate_cmd").catch(() => {});
  };

  const handleCopy = async () => {
    try {
      await invoke("toolbar_copy_cmd");
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        invoke("hide_toolbar_cmd").catch(() => {});
      }, 420);
    } catch {
      invoke("hide_toolbar_cmd").catch(() => {});
    }
  };

  const handlePaste = () => {
    invoke("toolbar_paste_cmd").catch(() => {});
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-transparent select-none">
      {/* 胶囊贴合整个透明窗口，且不抢焦点（无多余焦点环） */}
      <div className="flex h-full w-full items-center justify-center gap-1 rounded-[12px] border border-black/[0.12] bg-white/95 px-1.5 dark:border-white/15 dark:bg-[#1c1c1e]/95">
        <button
          onClick={handleTranslate}
          title={t("toolbar_translate")}
          aria-label={t("toolbar_translate")}
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 outline-none transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Languages className="h-[16px] w-[16px]" strokeWidth={1.9} />
        </button>

        <button
          onClick={handleCopy}
          title={copied ? t("toolbar_copied") : t("toolbar_copy")}
          aria-label={t("toolbar_copy")}
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 outline-none transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          {copied ? (
            <Check
              className="h-[16px] w-[16px] text-emerald-500 dark:text-emerald-400"
              strokeWidth={2.2}
            />
          ) : (
            <Copy className="h-[15px] w-[15px]" strokeWidth={1.9} />
          )}
        </button>

        <button
          onClick={handlePaste}
          title={t("toolbar_paste")}
          aria-label={t("toolbar_paste")}
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 outline-none transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Clipboard className="h-[15px] w-[15px]" strokeWidth={1.9} />
        </button>
      </div>
    </div>
  );
}
