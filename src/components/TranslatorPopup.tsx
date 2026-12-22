import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Pin,
  PinOff,
  RefreshCw,
  Volume2,
  X,
} from "lucide-react";
import { AppConfig, PopupPayload, TranslationResult } from "../types";
import { getEngineLabel, getLanguageLabel } from "../utils/languages";

const INITIAL_PAYLOAD: PopupPayload = {
  mode: "selection",
  sourceText: "",
  translatedText: "",
  detectedLang: "auto",
  targetLang: "zh-CN",
  engine: "google",
  loading: false,
  error: null,
};

export default function TranslatorPopup() {
  const [payload, setPayload] = useState<PopupPayload>(INITIAL_PAYLOAD);
  const [pinned, setPinned] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hideOnBlur, setHideOnBlur] = useState(true);
  const pinnedRef = useRef(pinned);
  const hideOnBlurRef = useRef(hideOnBlur);

  useEffect(() => {
    pinnedRef.current = pinned;
  }, [pinned]);

  useEffect(() => {
    hideOnBlurRef.current = hideOnBlur;
  }, [hideOnBlur]);

  useEffect(() => {
    invoke<AppConfig>("get_config")
      .then((cfg) => setHideOnBlur(cfg.hidePopupOnBlur))
      .catch(() => {});

    let unlistenUpdate: (() => void) | undefined;
    let unlistenFocus: (() => void) | undefined;

    listen<PopupPayload>("popup-update", (event) => {
      setPayload(event.payload);
      setCopied(false);
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    const win = getCurrentWindow();
    win
      .onFocusChanged(({ payload: focused }) => {
        if (!focused && !pinnedRef.current && hideOnBlurRef.current) {
          invoke("hide_popup_cmd").catch(() => {});
        }
      })
      .then((fn) => {
        unlistenFocus = fn;
      });

    return () => {
      if (unlistenUpdate) unlistenUpdate();
      if (unlistenFocus) unlistenFocus();
    };
  }, []);

  const handleClose = () => {
    invoke("hide_popup_cmd").catch(() => {});
  };

  const handleTogglePin = async () => {
    const next = !pinned;
    setPinned(next);
    try {
      await getCurrentWindow().setAlwaysOnTop(true);
    } catch {
      // noop
    }
  };

  const handleCopy = async () => {
    if (!payload.translatedText) return;
    try {
      await navigator.clipboard.writeText(payload.translatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // noop
    }
  };

  const handleSpeak = (text: string, lang: string) => {
    if (!text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "auto" ? "zh-CN" : lang;
    window.speechSynthesis.speak(utter);
  };

  const handleRetranslate = async (engine: string) => {
    if (!payload.sourceText.trim()) return;
    setPayload((prev) => ({ ...prev, loading: true, error: null, engine }));
    try {
      const res = await invoke<TranslationResult>("translate_cmd", {
        text: payload.sourceText,
        sourceLang: "auto",
        targetLang: payload.targetLang,
        engine,
        mode: payload.mode,
      });
      setPayload((prev) => ({
        ...prev,
        translatedText: res.translatedText,
        detectedLang: res.detectedLang,
        engine: res.engine,
        loading: false,
      }));
    } catch (err) {
      setPayload((prev) => ({
        ...prev,
        loading: false,
        error: String(err),
      }));
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-md">
      {/* 可拖拽顶部标题栏 */}
      <header
        data-tauri-drag-region
        className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5 cursor-move"
      >
        <div
          data-tauri-drag-region
          className="flex items-center gap-2 text-xs font-medium text-slate-700"
        >
          <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] text-indigo-600">
            {payload.mode === "screenshot" ? "截图翻译" : "划词翻译"}
          </span>
          <span className="text-slate-400">
            {getLanguageLabel(payload.detectedLang)} →{" "}
            {getLanguageLabel(payload.targetLang)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleTogglePin}
            title={pinned ? "取消钉住" : "钉住悬浮窗"}
            className={`rounded-lg p-1.5 transition ${
              pinned
                ? "bg-indigo-50 text-indigo-600"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            }`}
          >
            {pinned ? (
              <Pin className="h-3.5 w-3.5" />
            ) : (
              <PinOff className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={() => invoke("open_main_window_cmd").catch(() => {})}
            title="打开主窗口"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleClose}
            title="关闭"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* 内容区 */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-3 text-sm">
        {payload.sourceText && (
          <div className="rounded-xl bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-500 select-text">
            {payload.sourceText}
          </div>
        )}

        {payload.loading ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
            <span>
              {payload.mode === "screenshot" ? "正在识别并翻译…" : "正在翻译…"}
            </span>
          </div>
        ) : payload.error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 select-text">
            {payload.error}
          </div>
        ) : (
          <div className="flex-1 whitespace-pre-wrap text-[14px] leading-relaxed text-slate-800 select-text">
            {payload.translatedText || "暂无结果"}
          </div>
        )}
      </div>

      {/* 底部操作栏 */}
      <footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <span>{getEngineLabel(payload.engine)}</span>
          {payload.mode === "selection" && payload.sourceText && (
            <button
              onClick={() =>
                handleRetranslate(
                  payload.engine === "google" ? "mymemory" : "google"
                )
              }
              title="切换免费引擎重新翻译"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-indigo-600"
            >
              <RefreshCw className="h-3 w-3" />
              换源
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {payload.translatedText && (
            <>
              <button
                onClick={() =>
                  handleSpeak(payload.translatedText, payload.targetLang)
                }
                title="朗读译文"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    复制
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
