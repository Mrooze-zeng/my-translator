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
    <div className="flex h-screen w-screen flex-col items-center justify-end bg-transparent pb-2 select-none">
      {/* Hover 提示气泡 */}
      <div className="mb-1.5 flex h-6 items-center justify-center">
        {hoverTip && (
          <div className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-800 shadow-md">
            {copied && hoverTip === "copy" ? "已复制" : TIP_LABELS[hoverTip]}
          </div>
        )}
      </div>

      {/* 深色圆角胶囊 3 按钮 */}
      <div className="flex items-center gap-0.5 rounded-2xl border border-white/10 bg-[#1a1a1c]/95 px-1.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.48)] backdrop-blur-md">
        <button
          onClick={handleTranslate}
          onMouseEnter={() => setHoverTip("translate")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="翻译选中文本"
          className="flex h-8 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 hover:text-white active:scale-95"
        >
          <Languages className="h-[18px] w-[18px]" strokeWidth={1.9} />
        </button>

        <button
          onClick={handleCopy}
          onMouseEnter={() => setHoverTip("copy")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="复制"
          className="flex h-8 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 hover:text-white active:scale-95"
        >
          {copied ? (
            <Check
              className="h-[18px] w-[18px] text-emerald-400"
              strokeWidth={2.2}
            />
          ) : (
            <Copy className="h-[17px] w-[17px]" strokeWidth={1.9} />
          )}
        </button>

        <button
          onClick={handlePaste}
          onMouseEnter={() => setHoverTip("paste")}
          onMouseLeave={() => setHoverTip(null)}
          aria-label="粘贴"
          className="flex h-8 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 hover:text-white active:scale-95"
        >
          <Clipboard className="h-[17px] w-[17px]" strokeWidth={1.9} />
        </button>
      </div>
    </div>
  );
}
