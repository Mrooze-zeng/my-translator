import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Check, Copy, Languages } from "lucide-react";

export default function SelectionToolbar() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let unlistenFocus: (() => void) | undefined;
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
    invoke("toolbar_translate_cmd").catch(() => {});
  };

  const handleCopy = async () => {
    try {
      await invoke("toolbar_copy_cmd");
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        invoke("hide_toolbar_cmd").catch(() => {});
      }, 450);
    } catch {
      invoke("hide_toolbar_cmd").catch(() => {});
    }
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-transparent select-none">
      <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-[#1c1c1e]/95 px-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.42)] backdrop-blur-md">
        <button
          onClick={handleTranslate}
          title="翻译选中文本"
          aria-label="翻译"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 hover:text-white active:scale-95"
        >
          <Languages className="h-[19px] w-[19px]" strokeWidth={1.9} />
        </button>

        <div className="h-4 w-px bg-white/10" />

        <button
          onClick={handleCopy}
          title={copied ? "已复制" : "复制选中文本"}
          aria-label="复制"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 hover:text-white active:scale-95"
        >
          {copied ? (
            <Check
              className="h-[19px] w-[19px] text-emerald-400"
              strokeWidth={2.2}
            />
          ) : (
            <Copy className="h-[18px] w-[18px]" strokeWidth={1.9} />
          )}
        </button>
      </div>
    </div>
  );
}
