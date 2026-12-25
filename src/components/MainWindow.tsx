import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import {
  ArrowLeftRight,
  Bug,
  Camera,
  Check,
  ClipboardList,
  Copy,
  History,
  Info,
  Languages,
  Loader2,
  MousePointerClick,
  Settings,
  Volume2,
} from "lucide-react";
import { AppConfig, ClipboardHistoryItem, HistoryItem, OcrLanguage, TranslationResult } from "../types";
import { useI18n } from "../i18n";
import BrandLogo from "./BrandLogo";
import AboutTab from "./AboutTab";
import ClipboardTab from "./ClipboardTab";
import HistoryTab from "./HistoryTab";
import SettingsTab from "./SettingsTab";
import { formatShortcut } from "../utils/shortcuts";
import UpdateModal from "./UpdateModal";
import { DEFAULT_CONFIG } from "../constants/config";
import { GITHUB_ISSUE_URL } from "../constants/links";
import { useUpdater } from "../hooks/useUpdater";
import {
  clearClipboardImageCache,
  evictClipboardImageCache,
} from "../hooks/useClipboardImage";
import { applyTheme } from "../hooks/useTheme";
import {
  getEngineLabel,
  getLanguageLabel,
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
} from "../utils/languages";

type TabId = "translate" | "history" | "clipboard" | "settings" | "about";

export default function MainWindow() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabId>("translate");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  // 翻译状态
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("zh-CN");
  const [engine, setEngine] = useState<AppConfig["textEngine"]>("google");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [detectedLang, setDetectedLang] = useState("");
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 历史记录
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardHistoryItem[]>([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [ocrLanguages, setOcrLanguages] = useState<OcrLanguage[]>([]);

  const loadOcrLanguages = useCallback(async () => {
    try {
      const list = await invoke<OcrLanguage[]>("get_ocr_languages_cmd");
      setOcrLanguages(list);
    } catch {
      // noop
    }
  }, []);

  // 软件更新状态（不定时后台检测 + 弹窗提醒 + 关闭后同版本不再打扰）
  const [appVersion, setAppVersion] = useState("0.2.8");
  const {
    updateStatus,
    availableUpdate,
    updateMessage,
    downloadProgress,
    showUpdateModal,
    checkForUpdate: handleCheckUpdate,
    dismissUpdateModal,
    installUpdate: handleInstallUpdate,
  } = useUpdater(config.autoCheckUpdate);

  const loadInitialData = useCallback(async () => {
    try {
      const cfg = await invoke<AppConfig>("get_config");
      setConfig(cfg);
      setSourceLang(cfg.sourceLang);
      setTargetLang(cfg.targetLang);
      setEngine(cfg.textEngine);
    } catch {
      // 忽略预览环境错误
    }
    try {
      const ver = await getVersion();
      setAppVersion(ver);
    } catch {
      // 忽略预览环境错误
    }
    try {
      const items = await invoke<HistoryItem[]>("get_history");
      setHistory(items);
    } catch {
      // 忽略预览环境错误
    }
    try {
      const clipItems = await invoke<ClipboardHistoryItem[]>("get_clipboard_history_cmd");
      setClipboardHistory(clipItems);
    } catch {
      // 忽略预览环境错误
    }
    loadOcrLanguages();
  }, [loadOcrLanguages]);

  useEffect(() => {
    loadInitialData();
    let unlisten: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
    let unlistenClipboard: (() => void) | undefined;
    listen("history-updated", async () => {
      try {
        const items = await invoke<HistoryItem[]>("get_history");
        setHistory(items);
      } catch {
        // noop
      }
    }).then((fn) => {
      unlisten = fn;
    });
    listen<ClipboardHistoryItem[]>("clipboard-history-updated", (event) => {
      setClipboardHistory(event.payload || []);
    }).then((fn) => {
      unlistenClipboard = fn;
    });
    listen("open-settings", () => {
      setActiveTab("settings");
    }).then((fn) => {
      unlistenSettings = fn;
    });
    return () => {
      if (unlisten) unlisten();
      if (unlistenSettings) unlistenSettings();
      if (unlistenClipboard) unlistenClipboard();
    };
  }, [loadInitialData]);

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1500);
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

  const handleTranslate = async () => {
    if (!sourceText.trim() || translating) return;
    setTranslating(true);
    setTranslateError(null);
    try {
      const res = await invoke<TranslationResult>("translate_cmd", {
        text: sourceText,
        sourceLang,
        targetLang,
        engine,
        mode: "manual",
      });
      setTranslatedText(res.translatedText);
      setDetectedLang(res.detectedLang);
      if (config.autoCopyResult) {
        await navigator.clipboard.writeText(res.translatedText).catch(() => {});
      }
    } catch (err) {
      setTranslateError(String(err));
    } finally {
      setTranslating(false);
    }
  };

  const handleSwapLanguages = () => {
    const nextSource = targetLang;
    const nextTarget = sourceLang === "auto" ? "en" : sourceLang;
    setSourceLang(nextSource);
    setTargetLang(nextTarget);
    if (translatedText) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
  };

  const handleSaveConfig = async () => {
    setConfigError(null);
    setSavedNotice(null);
    try {
      const updated = await invoke<AppConfig>("update_config", { config });
      setConfig(updated);
      setEngine(updated.textEngine);
      setSourceLang(updated.sourceLang);
      setTargetLang(updated.targetLang);
      setSavedNotice("设置已保存并立即生效");
      try {
        localStorage.setItem("yike-theme", updated.theme);
      } catch {
        // noop
      }
      applyTheme(updated.theme);
      setTimeout(() => setSavedNotice(null), 2500);
    } catch (err) {
      setConfigError(String(err));
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      const items = await invoke<HistoryItem[]>("remove_history_item", { id });
      setHistory(items);
    } catch {
      // noop
    }
  };

  const handleClearHistory = async () => {
    try {
      await invoke("clear_all_history");
      setHistory([]);
    } catch {
      // noop
    }
  };

  const handleStartScreenshot = async () => {
    try {
      await invoke("start_screenshot_cmd");
    } catch (err) {
      setTranslateError(String(err));
    }
  };

  const handleTriggerSelection = async () => {
    try {
      await invoke("trigger_selection_from_ui");
    } catch (err) {
      setTranslateError(String(err));
    }
  };

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q)
    );
  }, [history, historyQuery]);

  const handleOpenUrl = async (url: string) => {
    try {
      await invoke("open_external_url_cmd", { url });
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const navItems: { id: TabId; label: string; icon: typeof Languages }[] = [
    { id: "translate", label: t("nav_translate"), icon: Languages },
    { id: "clipboard", label: t("nav_clipboard"), icon: ClipboardList },
    { id: "history", label: t("nav_history"), icon: History },
    { id: "settings", label: t("nav_settings"), icon: Settings },
    { id: "about", label: t("nav_about"), icon: Info },
  ];

  return (
    <div className="flex h-screen w-screen bg-slate-50 text-slate-800 select-none dark:bg-[#111113] dark:text-neutral-100">
      {/* 左侧导航栏 */}
      <aside className="flex w-52 flex-col border-r border-slate-200/80 bg-white px-3 py-5 dark:border-white/10 dark:bg-[#18181b]">
        <div className="mb-6 flex items-center gap-2.5 px-2.5">
          <BrandLogo className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-neutral-100">
              {t("brand_name")}
            </h1>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500">{t("brand_sub")}</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-neutral-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.id === "settings" && updateStatus === "available" && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-indigo-500" />
                )}
              </button>
            );
          })}
        </nav>

        {/* 快捷操作与热键提示 */}
        <div className="mt-4 space-y-2 rounded-2xl border border-slate-200/70 bg-slate-50/90 p-3 dark:border-white/10 dark:bg-[#111113]/70">
          <button
            onClick={handleStartScreenshot}
            className="flex w-full items-center justify-between rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <span className="flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" />
              {t("btn_screenshot")}
            </span>
            <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">
              {formatShortcut(config.screenshotShortcut)}
            </kbd>
          </button>

          <button
            onClick={handleTriggerSelection}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-white/10 dark:bg-[#1f1f23] dark:text-neutral-200 dark:hover:border-indigo-400/50 dark:hover:text-indigo-300"
          >
            <span className="flex items-center gap-1.5">
              <MousePointerClick className="h-3.5 w-3.5" />
              {t("btn_selection")}
            </span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-white/10 dark:text-neutral-400">
              {formatShortcut(config.selectionShortcut)}
            </kbd>
          </button>

          <p className="px-0.5 text-[11px] leading-relaxed text-slate-400 dark:text-neutral-500">
            {t("tray_hint")}
          </p>

          <button
            onClick={() => handleOpenUrl(GITHUB_ISSUE_URL)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-transparent py-1.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-indigo-300"
          >
            <Bug className="h-3.5 w-3.5" />
            {t("btn_issue")}
          </button>
        </div>
      </aside>

      {/* 右侧主内容区 */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {activeTab === "translate" && (
          <div className="flex h-full flex-col p-6">
            {/* 顶部语言与引擎工具栏 */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="rounded-lg bg-transparent px-2.5 py-1 text-sm font-medium text-slate-700 outline-none hover:bg-slate-50 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  {SOURCE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-white dark:bg-[#18181b]">
                      {l.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleSwapLanguages}
                  title={t("swap_lang")}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="rounded-lg bg-transparent px-2.5 py-1 text-sm font-medium text-slate-700 outline-none hover:bg-slate-50 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  {TARGET_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-white dark:bg-[#18181b]">
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={engine}
                  onChange={(e) =>
                    setEngine(e.target.value as AppConfig["textEngine"])
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm outline-none hover:border-indigo-300 dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-200"
                >
                  <option value="google" className="bg-white dark:bg-[#18181b]">{t("engine_google_fallback")}</option>
                  <option value="edge" className="bg-white dark:bg-[#18181b]">{t("engine_edge_cn")}</option>
                  <option value="mymemory" className="bg-white dark:bg-[#18181b]">{t("engine_mymemory")}</option>
                  <option value="openai" className="bg-white dark:bg-[#18181b]">{t("engine_openai")}</option>
                </select>

                <button
                  onClick={handleTranslate}
                  disabled={translating || !sourceText.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {translating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Languages className="h-3.5 w-3.5" />
                  )}
                  {t("btn_translate")}
                </button>
              </div>
            </div>

            {/* 原文与译文双栏 */}
            <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-2">
              <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {t("label_source")}
                    {detectedLang && sourceLang === "auto"
                      ? ` · ${t("detected_prefix")} ${getLanguageLabel(detectedLang)}`
                      : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    {sourceText && (
                      <>
                        <button
                          onClick={() => handleSpeak(sourceText, sourceLang)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title={t("speak_source")}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setSourceText("");
                            setTranslatedText("");
                            setTranslateError(null);
                          }}
                          className="rounded-lg px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          {t("clear")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      handleTranslate();
                    }
                  }}
                  placeholder={t("placeholder_source")}
                  className="flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-slate-800 outline-none placeholder:text-slate-300 select-text dark:text-neutral-100 dark:placeholder:text-neutral-600"
                />
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-white/10 dark:text-neutral-500">
                  <span>{t("chars_count", { count: sourceText.length })}</span>
                  <span>{t("hint_ctrl_enter")}</span>
                </div>
              </div>

              <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>{t("label_result")} · {getEngineLabel(engine)}</span>
                  <div className="flex items-center gap-1">
                    {translatedText && (
                      <>
                        <button
                          onClick={() => handleSpeak(translatedText, targetLang)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title={t("speak_result")}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleCopy(translatedText, "main-result")}
                          className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          {copiedId === "main-result" ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              {t("copied")}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {t("copy")}
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {translateError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 select-text">
                    {translateError}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 select-text dark:text-neutral-100">
                    {translatedText ? (
                      translatedText
                    ) : (
                      <span className="text-slate-300 dark:text-neutral-600">
                        {translating ? t("translating") : t("placeholder_result")}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-white/10 dark:text-neutral-500">
                  <span>{getLanguageLabel(targetLang)}</span>
                  <span>
                    {config.ocrEngine === "offline"
                      ? t("ocr_status_offline")
                      : config.ocrApiKey
                      ? t("ocr_status_vision_ok")
                      : t("ocr_status_vision_no_key")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "clipboard" && (
          <ClipboardTab
            items={clipboardHistory}
            enabled={config.enableClipboardHistory}
            onToggleEnabled={async (next) => {
              try {
                const updated = await invoke<AppConfig>(
                  "set_clipboard_watch_enabled_cmd",
                  { enabled: next }
                );
                setConfig(updated);
              } catch {
                setConfig((prev) => ({ ...prev, enableClipboardHistory: next }));
              }
            }}
            onDelete={async (id) => {
              try {
                const updated = await invoke<ClipboardHistoryItem[]>(
                  "remove_clipboard_item_cmd",
                  { id }
                );
                evictClipboardImageCache(id);
                setClipboardHistory(updated);
              } catch {
                // noop
              }
            }}
            onClearAll={async () => {
              try {
                await invoke("clear_all_clipboard_history_cmd");
                clearClipboardImageCache();
                setClipboardHistory([]);
              } catch {
                // noop
              }
            }}
            onTranslateText={(text) => {
              setSourceText(text);
              setTranslatedText("");
              setTranslateError(null);
              setActiveTab("translate");
            }}
          />
        )}

        {activeTab === "history" && (
          <HistoryTab
            history={history}
            filteredHistory={filteredHistory}
            query={historyQuery}
            copiedId={copiedId}
            onQueryChange={setHistoryQuery}
            onClearAll={handleClearHistory}
            onCopy={handleCopy}
            onDelete={handleDeleteHistory}
          />
        )}

        {activeTab === "settings" && (
          <SettingsTab
            config={config}
            appVersion={appVersion}
            ocrLanguages={ocrLanguages}
            updateStatus={updateStatus}
            availableUpdate={availableUpdate}
            updateMessage={updateMessage}
            downloadProgress={downloadProgress}
            configError={configError}
            savedNotice={savedNotice}
            onChangeConfig={setConfig}
            onSaveConfig={handleSaveConfig}
            onCheckUpdate={handleCheckUpdate}
            onInstallUpdate={handleInstallUpdate}
            onRefreshOcrLanguages={loadOcrLanguages}
          />
        )}

        {activeTab === "about" && (
          <AboutTab
            appVersion={appVersion}
            onOpenUrl={handleOpenUrl}
            onCheckUpdate={() => {
              setActiveTab("settings");
              handleCheckUpdate(false);
            }}
          />
        )}
      </main>

      <UpdateModal
        open={showUpdateModal}
        currentVersion={appVersion}
        update={availableUpdate}
        status={updateStatus}
        progress={downloadProgress}
        message={updateMessage}
        onDismiss={dismissUpdateModal}
        onInstall={handleInstallUpdate}
      />
    </div>
  );
}
