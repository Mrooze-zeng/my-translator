import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Copy,
  ExternalLink,
  Languages,
  Loader2,
  Pin,
  SlidersHorizontal,
  Volume2,
  WrapText,
  X,
} from "lucide-react";
import { AppConfig, PopupPayload, TranslationResult } from "../types";
import BrandLogo from "./BrandLogo";
import { useI18n } from "../i18n";
import {
  getEngineLabel,
  getLanguageLabel,
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
} from "../utils/languages";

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

const MAC_ACCESSIBILITY_PERMISSION_ERROR = "macos-accessibility-permission-required";
const MAC_SCREEN_CAPTURE_PERMISSION_ERROR = "macos-screen-capture-permission-required";

export default function TranslatorPopup() {
  const { t } = useI18n();
  const [payload, setPayload] = useState<PopupPayload>(INITIAL_PAYLOAD);
  const [draftText, setDraftText] = useState("");
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("zh-CN");
  const [pinned, setPinned] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hideOnBlur, setHideOnBlur] = useState(true);
  const [resultExpanded, setResultExpanded] = useState(true);
  const pinnedRef = useRef(pinned);
  const hideOnBlurRef = useRef(hideOnBlur);

  useEffect(() => {
    pinnedRef.current = pinned;
  }, [pinned]);

  useEffect(() => {
    hideOnBlurRef.current = hideOnBlur;
  }, [hideOnBlur]);

  useEffect(() => {
    const isDemo = new URLSearchParams(window.location.search).get("demo") === "1";
    if (isDemo) {
      setPayload({
        mode: "selection",
        sourceText: "Seamless translation at your fingertips.",
        translatedText: "指尖轻触，畅享无缝翻译。",
        detectedLang: "en",
        targetLang: "zh-CN",
        engine: "google",
        loading: false,
        error: null,
      });
      setDraftText("Seamless translation at your fingertips.");
      return;
    }

    invoke<AppConfig>("get_config")
      .then((cfg) => {
        setHideOnBlur(cfg.hidePopupOnBlur);
        setSourceLang(cfg.sourceLang);
        setTargetLang(cfg.targetLang);
      })
      .catch(() => {});

    let unlistenUpdate: (() => void) | undefined;
    let unlistenFocus: (() => void) | undefined;

    listen<PopupPayload>("popup-update", (event) => {
      const next = event.payload;
      setPayload(next);
      setDraftText(next.sourceText);
      if (next.targetLang) setTargetLang(next.targetLang);
      setResultExpanded(true);
      setCopiedKey(null);
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    try {
      const win = getCurrentWindow();
      win
        .onFocusChanged(({ payload: focused }) => {
          if (!focused && !pinnedRef.current && hideOnBlurRef.current) {
            invoke("hide_popup_cmd").catch(() => {});
          }
        })
        .then((fn) => {
          unlistenFocus = fn;
        })
        .catch(() => {});
    } catch {
      // noop
    }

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

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // noop
    }
  };

  const handlePasteToInput = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setDraftText(text);
    } catch {
      // noop
    }
  };

  const handleCleanLineBreaks = () => {
    setDraftText((prev) => prev.replace(/\s*\r?\n\s*/g, " ").trim());
  };

  const handleSpeak = (text: string, lang: string) => {
    if (!text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "auto" ? "zh-CN" : lang;
    window.speechSynthesis.speak(utter);
  };

  const handleTranslate = async (
    nextSource = sourceLang,
    nextTarget = targetLang,
    nextEngine?: string
  ) => {
    const query = draftText.trim();
    if (!query) return;

    const eng = nextEngine ?? (payload.engine.startsWith("vision:") ? "google" : payload.engine);
    setPayload((prev) => ({
      ...prev,
      sourceText: query,
      loading: true,
      error: null,
      engine: eng,
      targetLang: nextTarget,
    }));
    setResultExpanded(true);

    try {
      const res = await invoke<TranslationResult>("translate_cmd", {
        text: query,
        sourceLang: nextSource,
        targetLang: nextTarget,
        engine: eng,
        mode: payload.mode,
      });
      setPayload((prev) => ({
        ...prev,
        sourceText: res.sourceText,
        translatedText: res.translatedText,
        detectedLang: res.detectedLang,
        targetLang: res.targetLang,
        engine: res.engine,
        loading: false,
        error: null,
      }));
    } catch (err) {
      setPayload((prev) => ({
        ...prev,
        loading: false,
        error: String(err),
      }));
    }
  };

  const handleSwapLang = () => {
    const nextS = targetLang;
    const nextT = sourceLang === "auto" ? "en" : sourceLang;
    setSourceLang(nextS);
    setTargetLang(nextT);
    handleTranslate(nextS, nextT);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-black/10 bg-white text-neutral-800 shadow-[0_14px_40px_rgba(0,0,0,0.18)] dark:border-white/10 dark:bg-[#141416] dark:text-neutral-100 dark:shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
      {/* 顶部标题栏（可拖拽） */}
      <header
        data-tauri-drag-region
        className="flex items-center justify-between px-3 py-2 cursor-move"
      >
        <button
          onClick={handleTogglePin}
          title={pinned ? "取消钉住" : "钉住悬浮窗"}
          className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
            pinned
              ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
              : "text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
          }`}
        >
          <Pin className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-0.5">
          <button
            onClick={() => invoke("open_settings_cmd").catch(() => {})}
            title="打开设置"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleClose}
            title="关闭"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-rose-500/15 hover:text-rose-500 dark:text-neutral-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-3 pb-3">
        {/* 可编辑原文输入卡片 */}
        <section className="flex flex-col rounded-xl border border-black/10 bg-neutral-50 p-2.5 dark:border-white/10 dark:bg-[#1b1b1e]">
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleTranslate();
              }
            }}
            rows={3}
            placeholder="输入或粘贴需要翻译的文本…"
            className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 select-text dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />

          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleCopy(draftText, "source")}
                title="复制原文"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
              >
                {copiedKey === "source" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                onClick={handlePasteToInput}
                title="粘贴剪贴板"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
              >
                <Clipboard className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleCleanLineBreaks}
                title="合并换行"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => handleSpeak(draftText, payload.detectedLang)}
                title="朗读原文"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>

              {payload.detectedLang && payload.detectedLang !== "auto" && (
                <span className="ml-1 rounded-md bg-black/5 px-2 py-0.5 text-[11px] text-neutral-600 dark:bg-white/10 dark:text-neutral-300">
                  {getLanguageLabel(payload.detectedLang)}
                </span>
              )}
            </div>

            <button
              onClick={() => handleTranslate()}
              disabled={payload.loading || !draftText.trim()}
              title={t("popup_retranslate")}
              className="flex h-7 w-9 items-center justify-center rounded-lg bg-[#b85d19] text-white transition hover:bg-[#cf6b20] disabled:opacity-45"
            >
              {payload.loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Languages className="h-4 w-4" />
              )}
            </button>
          </div>
        </section>

        {/* 语言切换条 */}
        <section className="flex items-center justify-between rounded-xl border border-black/10 bg-neutral-50 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#1b1b1e]">
          <select
            value={sourceLang}
            onChange={(e) => {
              const v = e.target.value;
              setSourceLang(v);
              handleTranslate(v, targetLang);
            }}
            className="flex-1 bg-transparent px-1 py-0.5 text-neutral-700 outline-none cursor-pointer dark:text-neutral-200"
          >
            {SOURCE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-white dark:bg-[#1b1b1e]">
                {l.label}
              </option>
            ))}
          </select>

          <button
            onClick={handleSwapLang}
            title={t("swap_lang")}
            className="mx-2 flex h-6 w-6 items-center justify-center rounded-md text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <select
            value={targetLang}
            onChange={(e) => {
              const v = e.target.value;
              setTargetLang(v);
              handleTranslate(sourceLang, v);
            }}
            className="flex-1 bg-transparent px-1 py-0.5 text-neutral-700 outline-none cursor-pointer dark:text-neutral-200"
          >
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-white dark:bg-[#1b1b1e]">
                {l.label}
              </option>
            ))}
          </select>
        </section>

        {/* 翻译结果卡片 */}
        <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-black/10 bg-neutral-50 dark:border-white/10 dark:bg-[#1b1b1e]">
          <button
            onClick={() => setResultExpanded((prev) => !prev)}
            className="flex items-center justify-between px-3 py-2 text-xs hover:bg-black/5 dark:hover:bg-white/5 transition"
          >
            <div className="flex items-center gap-2">
              <BrandLogo className="h-5 w-5 shrink-0 rounded-md" />
              <span className="font-medium text-neutral-700 dark:text-neutral-200">
                {getEngineLabel(payload.engine)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {payload.loading && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500 dark:text-amber-400" />
              )}
              {payload.error && (
                <AlertCircle className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
              )}
              {resultExpanded ? (
                <ChevronUp className="h-4 w-4 text-neutral-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-neutral-400" />
              )}
            </div>
          </button>

          {resultExpanded && (
            <div className="flex flex-1 flex-col justify-between border-t border-black/5 px-3 py-2.5 dark:border-white/5">
              {payload.loading ? (
                <div className="py-4 text-xs text-neutral-500 dark:text-neutral-400">
                  {payload.mode === "screenshot"
                    ? t("popup_ocr_loading")
                    : t("popup_loading")}
                </div>
              ) : payload.error ? (
                payload.error === MAC_ACCESSIBILITY_PERMISSION_ERROR ||
                payload.error === MAC_SCREEN_CAPTURE_PERMISSION_ERROR ? (
                  <div className="space-y-3 text-xs leading-relaxed text-rose-500 dark:text-rose-400">
                    <p>
                      {t(
                        payload.error === MAC_SCREEN_CAPTURE_PERMISSION_ERROR
                          ? "mac_screen_permission_missing"
                          : "mac_permission_missing"
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        invoke("open_macos_permission_settings_cmd", {
                          permission:
                            payload.error === MAC_SCREEN_CAPTURE_PERMISSION_ERROR
                              ? "screen_capture"
                              : "accessibility",
                        }).catch(() => {})
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1.5 font-medium text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-300"
                    >
                      {t("mac_permission_open_settings")}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="text-xs leading-relaxed text-rose-500 dark:text-rose-400 select-text">
                    {payload.error}
                  </div>
                )
              ) : (
                <div className="whitespace-pre-wrap text-[14px] leading-relaxed text-neutral-900 select-text dark:text-neutral-100">
                  {payload.translatedText || t("popup_empty")}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {payload.translatedText && (
                    <>
                      <button
                        onClick={() =>
                          handleSpeak(payload.translatedText, targetLang)
                        }
                        title={t("speak_result")}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          handleCopy(payload.translatedText, "result")
                        }
                        title={t("history_copy_result")}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
                      >
                        {copiedKey === "result" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                </div>

                {payload.mode === "selection" && (
                  <button
                    onClick={() =>
                      handleTranslate(
                        sourceLang,
                        targetLang,
                        payload.engine === "google" ? "mymemory" : "google"
                      )
                    }
                    className="rounded-md px-2 py-0.5 text-[11px] text-neutral-500 transition hover:bg-black/5 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-200"
                  >
                    {t("popup_retry_engine")}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
