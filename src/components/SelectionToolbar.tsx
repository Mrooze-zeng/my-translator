import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check, Clipboard, Copy, Languages } from "lucide-react";

type HoverTip = "translate" | "copy" | "paste" | null;

const TIP_LABELS: Record<Exclude<HoverTip, null>, string> = {
  translate: "翻译选中文本",
  copy: "复制选中文本",
  paste: "粘贴剪贴板",
};

export default function SelectionToolbar() {
  const [copied, setCopied] = useState(false);
  const [hoverTip, setHoverTip] = useState<HoverTip>(null);

  useEffect(() => {
    let unlistenFocus: (() => void) | undefined;
    const win = getCurrentWindow();

    win
      .onFocusChanged(({ payload: focused }) => {
        if (!focused) {
          setCopied(false);
          setHoverTip(null);
          invoke("hide_toolbar_cmd").catch(() => {});
        }
      })
      .then((fn) => {
        unlistenFocus = fn;
      });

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
    setHoverTip(null);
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
    setHoverTip(null);
    invoke("toolbar_paste_cmd").catch(() => {});
  };

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-end bg-transparent pb-1.5 select-none">
      {/* 紧凑 Hover 提示气泡 */}
      <div className="mb-1 flex h-5 items-center justify-center">
        {hoverTip && (
          <div className="rounded-md border border-black/10 bg-white px-2 py-0.5 text-[10px] font-medium leading-tight text-neutral-800 shadow-sm dark:border-white/10 dark:bg-neutral-800 dark:text-neutral-100">
            {copied && hoverTip === "copy" ? "已复制" : TIP_LABELS[hoverTip]}
          </div>
        )}
      </div>

      {/* 紧凑圆角胶囊：细腻边框 + 适中宽高，自适应浅色/深色主题 */}
      <div className="flex h-10 items-center gap-0.5 rounded-[13px] border border-black/[0.12] bg-white/95 px-1 shadow-[0_4px_14px_rgba(0,0,0,0.14)] backdrop-blur-md dark:border-white/15 dark:bg-[#1c1c1e]/95 dark:shadow-[0_6px_18px_rgba(0,0,0,0.5)]">
        <button
          onClick={handleTranslate}
          onMouseEnter={() => setHoverTip("translate")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="翻译选中文本"
          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Languages className="h-[16px] w-[16px]" strokeWidth={1.9} />
        </button>

        <button
          onClick={handleCopy}
          onMouseEnter={() => setHoverTip("copy")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="复制"
          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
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
          onMouseEnter={() => setHoverTip("paste")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="粘贴"
          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-neutral-700 transition hover:bg-black/[0.08] hover:text-neutral-950 active:scale-95 dark:text-white/90 dark:hover:bg-white/15 dark:hover:text-white"
        >
          <Clipboard className="h-[15px] w-[15px]" strokeWidth={1.9} />
        </button>
      </div>
    </div>
  );
}
