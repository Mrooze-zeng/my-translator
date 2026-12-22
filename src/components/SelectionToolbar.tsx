import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check, Clipboard, Copy, Languages } from "lucide-react";

export default function SelectionToolbar() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let unlistenFocus: (() => void) | undefined;
    try {
      const win = getCurrentWindow();
      win
        .onFocusChanged(({ payload: focused }) => {
          if (!focused) {
            setCopied(false);
            invoke("hide_toolbar_cmd").catch(() => {});
          }
        })
        .then((fn) => {
          unlistenFocus = fn;
        })
        .catch(() => {});
    } catch {
      // 忽略浏览器预览模式下的非 Tauri 环境异常
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        invoke("hide_toolbar_cmd").catch(() => {});
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (unlistenFocus) unlistenFocus();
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
      {/* 胶囊贴合整个透明窗口，避免多余留白与系统外框 */}
      <div className="flex h-full w-full items-center justify-center gap-1 rounded-[12px] border border-black/[0.12] bg-white/95 px-1.5 dark:border-white/15 dark:bg-[#1c1c1e]/95">
        <button
          onClick={handleTranslate}
          title="翻译选中文本"
          aria-label="翻译选中文本"
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Languages className="h-[16px] w-[16px]" strokeWidth={1.9} />
        </button>

        <button
          onClick={handleCopy}
          title={copied ? "已复制" : "复制选中文本"}
          aria-label="复制"
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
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
          title="粘贴剪贴板"
          aria-label="粘贴"
          className="flex h-8 w-8 items-center justify-center rounded-[8px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Clipboard className="h-[15px] w-[15px]" strokeWidth={1.9} />
        </button>
      </div>
    </div>
  );
}
