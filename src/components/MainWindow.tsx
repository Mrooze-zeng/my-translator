import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { check, Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  ArrowLeftRight,
  Bug,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  Info,
  Languages,
  Loader2,
  Monitor,
  Moon,
  MousePointerClick,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
} from "lucide-react";
import { AppConfig, HistoryItem, OcrLanguage, ThemeMode, TranslationResult } from "../types";
import { applyTheme } from "../hooks/useTheme";
import {
  getEngineLabel,
  getLanguageLabel,
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
} from "../utils/languages";

type TabId = "translate" | "history" | "settings" | "about";

const GITHUB_REPO_URL = "https://github.com/Mrooze-zeng/yikra";
const GITHUB_ISSUE_URL = "https://github.com/Mrooze-zeng/yikra/issues/new";
const WEBSITE_URL = "https://mrooze-zeng.github.io/yikra/";

const DEFAULT_CONFIG: AppConfig = {
  selectionShortcut: "Alt+D",
  screenshotShortcut: "Alt+S",
  sourceLang: "auto",
  targetLang: "zh-CN",
  textEngine: "google",
  ocrBaseUrl: "https://api.openai.com/v1",
  ocrApiKey: "",
  ocrModel: "gpt-4o-mini",
  autoCopyResult: false,
  hidePopupOnBlur: true,
  selectionMode: "toolbar",
  autoSelectionToolbar: true,
  theme: "system",
  autostart: false,
  autoCheckUpdate: true,
  ocrEngine: "offline",
  ocrLang: "auto",
};

const OCR_PRESETS = [
  {
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    name: "通义千问 Qwen-VL",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-vl-plus",
  },
  {
    name: "硅基流动",
    baseUrl: "https://api.siliconflow.cn/v1",
    model: "Qwen/Qwen2.5-VL-7B-Instruct",
  },
  {
    name: "Ollama 本地",
    baseUrl: "http://localhost:11434/v1",
    model: "llava",
  },
];

export default function MainWindow() {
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

  // 软件更新状态
  const [appVersion, setAppVersion] = useState("0.1.3");
  const [updateStatus, setUpdateStatus] = useState<
    "idle" | "checking" | "available" | "latest" | "downloading" | "error"
  >("idle");
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);

  const handleCheckUpdate = useCallback(async (silent = false) => {
    if (!silent) {
      setUpdateStatus("checking");
      setUpdateMessage(null);
    }
    try {
      const update = await check();
      if (update) {
        setAvailableUpdate(update);
        setUpdateStatus("available");
        setUpdateMessage(
          update.body ? update.body.slice(0, 240) : `发现新版本 v${update.version}`
        );
      } else if (!silent) {
        setAvailableUpdate(null);
        setUpdateStatus("latest");
        setUpdateMessage("当前已是最新版本");
      }
    } catch (err) {
      if (!silent) {
        setUpdateStatus("error");
        setUpdateMessage(`检查更新失败: ${String(err)}`);
      }
    }
  }, []);

  const handleInstallUpdate = async () => {
    if (!availableUpdate) return;
    setUpdateStatus("downloading");
    setDownloadProgress(0);
    setUpdateMessage("正在下载更新包…");
    try {
      let downloaded = 0;
      let total = 0;
      await availableUpdate.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? 0;
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (total > 0) {
            setDownloadProgress(Math.min(100, Math.round((downloaded / total) * 100)));
          }
        } else if (event.event === "Finished") {
          setDownloadProgress(100);
          setUpdateMessage("下载完成，正在重启应用…");
        }
      });
      await relaunch();
    } catch (err) {
      setUpdateStatus("error");
      setUpdateMessage(`安装更新失败: ${String(err)}`);
    }
  };

  const loadInitialData = useCallback(async () => {
    try {
      const cfg = await invoke<AppConfig>("get_config");
      setConfig(cfg);
      setSourceLang(cfg.sourceLang);
      setTargetLang(cfg.targetLang);
      setEngine(cfg.textEngine);
      if (cfg.autoCheckUpdate) {
        handleCheckUpdate(true);
      }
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
    loadOcrLanguages();
  }, [handleCheckUpdate, loadOcrLanguages]);

  useEffect(() => {
    loadInitialData();
    let unlisten: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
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
    listen("open-settings", () => {
      setActiveTab("settings");
    }).then((fn) => {
      unlistenSettings = fn;
    });
    return () => {
      if (unlisten) unlisten();
      if (unlistenSettings) unlistenSettings();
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

  const filteredHistory = history.filter((item) => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.sourceText.toLowerCase().includes(q) ||
      item.translatedText.toLowerCase().includes(q)
    );
  });

  const handleOpenUrl = async (url: string) => {
    try {
      await invoke("open_external_url_cmd", { url });
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const navItems: { id: TabId; label: string; icon: typeof Languages }[] = [
    { id: "translate", label: "文本翻译", icon: Languages },
    { id: "history", label: "历史记录", icon: History },
    { id: "settings", label: "偏好设置", icon: Settings },
    { id: "about", label: "关于 / 反馈", icon: Info },
  ];

  return (
    <div className="flex h-screen w-screen bg-slate-50 text-slate-800 select-none dark:bg-[#111113] dark:text-neutral-100">
      {/* 左侧导航栏 */}
      <aside className="flex w-52 flex-col border-r border-slate-200/80 bg-white px-3 py-5 dark:border-white/10 dark:bg-[#18181b]">
        <div className="mb-6 flex items-center gap-2.5 px-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-neutral-100">
              Yikra 译卡
            </h1>
            <p className="text-[11px] text-slate-400 dark:text-neutral-500">划词 · 截图 · 轻译</p>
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
              截图 / 标注
            </span>
            <kbd className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]">
              {config.screenshotShortcut}
            </kbd>
          </button>

          <button
            onClick={handleTriggerSelection}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-white/10 dark:bg-[#1f1f23] dark:text-neutral-200 dark:hover:border-indigo-400/50 dark:hover:text-indigo-300"
          >
            <span className="flex items-center gap-1.5">
              <MousePointerClick className="h-3.5 w-3.5" />
              划词翻译
            </span>
            <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-white/10 dark:text-neutral-400">
              {config.selectionShortcut}
            </kbd>
          </button>

          <p className="px-0.5 text-[11px] leading-relaxed text-slate-400 dark:text-neutral-500">
            关闭窗口将最小化至系统托盘，全局快捷键持续可用。
          </p>

          <button
            onClick={() => handleOpenUrl(GITHUB_ISSUE_URL)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-transparent py-1.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-indigo-300"
          >
            <Bug className="h-3.5 w-3.5" />
            提交 Issue / 反馈问题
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
                  title="互换语言"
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
                  <option value="google" className="bg-white dark:bg-[#18181b]">Google 免费（自动兜底）</option>
                  <option value="mymemory" className="bg-white dark:bg-[#18181b]">MyMemory 免费</option>
                  <option value="openai" className="bg-white dark:bg-[#18181b]">OpenAI 兼容接口</option>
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
                  立即翻译
                </button>
              </div>
            </div>

            {/* 原文与译文双栏 */}
            <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-2">
              <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>
                    原文
                    {detectedLang && sourceLang === "auto"
                      ? ` · 检测到 ${getLanguageLabel(detectedLang)}`
                      : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    {sourceText && (
                      <>
                        <button
                          onClick={() => handleSpeak(sourceText, sourceLang)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="朗读原文"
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
                          清空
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
                  placeholder="在此输入或粘贴需要翻译的文本，按 Ctrl + Enter 快速翻译…"
                  className="flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-slate-800 outline-none placeholder:text-slate-300 select-text dark:text-neutral-100 dark:placeholder:text-neutral-600"
                />
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-white/10 dark:text-neutral-500">
                  <span>{sourceText.length} 字符</span>
                  <span>Ctrl + Enter 翻译</span>
                </div>
              </div>

              <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span>译文 · {getEngineLabel(engine)}</span>
                  <div className="flex items-center gap-1">
                    {translatedText && (
                      <>
                        <button
                          onClick={() => handleSpeak(translatedText, targetLang)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="朗读译文"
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
                              已复制
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              复制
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
                        {translating ? "正在翻译中…" : "翻译结果将显示在这里"}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-white/10 dark:text-neutral-500">
                  <span>{getLanguageLabel(targetLang)}</span>
                  <span>
                    {config.ocrEngine === "offline"
                      ? "本地离线 OCR 已就绪"
                      : config.ocrApiKey
                      ? "视觉 OCR 已就绪"
                      : "未配置视觉 OCR Key"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "history" && (
          <div className="flex h-full flex-col p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="搜索历史原文或译文…"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 shadow-sm outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                />
              </div>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空记录
                </button>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {filteredHistory.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/60 text-sm text-slate-400 dark:border-white/10 dark:bg-[#18181b]/60 dark:text-neutral-500">
                  <History className="mb-2 h-8 w-8 text-slate-300 dark:text-neutral-600" />
                  暂无符合条件的翻译记录
                </div>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-indigo-200 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-indigo-500/40"
                  >
                    <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-neutral-500">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                          {item.mode === "selection"
                            ? "划词"
                            : item.mode === "screenshot"
                            ? "截图"
                            : "手动"}
                        </span>
                        <span>
                          {getLanguageLabel(item.sourceLang)} →{" "}
                          {getLanguageLabel(item.targetLang)}
                        </span>
                        <span>{getEngineLabel(item.engine)}</span>
                        <span>{item.createdAt}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            handleCopy(item.translatedText, item.id)
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          title="复制译文"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteHistory(item.id)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mb-1.5 text-xs leading-relaxed text-slate-500 line-clamp-2 select-text dark:text-neutral-400">
                      {item.sourceText}
                    </p>
                    <p className="text-sm leading-relaxed text-slate-800 line-clamp-3 select-text dark:text-neutral-100">
                      {item.translatedText}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="flex h-full flex-col overflow-y-auto p-6">
            <div className="mx-auto w-full max-w-2xl space-y-5">
              {/* 外观与开机启动 */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  外观与系统
                </h2>

                <div className="mb-4">
                  <span className="mb-2 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                    界面主题
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "system", label: "跟随系统", icon: Monitor },
                        { id: "light", label: "浅色模式", icon: Sun },
                        { id: "dark", label: "深色模式", icon: Moon },
                      ] as { id: ThemeMode; label: string; icon: typeof Monitor }[]
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = config.theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setConfig({ ...config, theme: opt.id });
                            applyTheme(opt.id);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                            active
                              ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-white/20"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={config.autostart}
                    onChange={(e) =>
                      setConfig({ ...config, autostart: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  开机自动启动 Yikra
                </label>
              </section>

              {/* 软件更新（热更新） */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                      软件更新
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400 dark:text-neutral-500">
                      当前版本 v{appVersion} · 支持签名校验在线更新
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {updateStatus === "available" && availableUpdate && (
                      <button
                        type="button"
                        onClick={handleInstallUpdate}
                        className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        更新至 v{availableUpdate.version}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCheckUpdate(false)}
                      disabled={
                        updateStatus === "checking" ||
                        updateStatus === "downloading"
                      }
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-200"
                    >
                      {updateStatus === "checking" ||
                      updateStatus === "downloading" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      {updateStatus === "checking" ? "检查中…" : "检查更新"}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={config.autoCheckUpdate}
                    onChange={(e) =>
                      setConfig({ ...config, autoCheckUpdate: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  启动时自动检查新版本
                </label>

                {updateStatus === "downloading" && (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                      <span>{updateMessage}</span>
                      <span>{downloadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className="h-full bg-indigo-600 transition-all"
                        style={{ width: `${downloadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {updateMessage && updateStatus !== "downloading" && (
                  <p
                    className={`mt-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      updateStatus === "error"
                        ? "text-rose-500"
                        : updateStatus === "available"
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {updateMessage}
                  </p>
                )}
              </section>

              {/* 快捷键设置 */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <h2 className="mb-1 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  全局快捷键
                </h2>
                <p className="mb-4 text-xs text-slate-400">
                  支持组合键格式，例如 <code>Alt+D</code>、
                  <code>Ctrl+Shift+S</code>、<code>Alt+Q</code>
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                      划词翻译快捷键
                    </span>
                    <input
                      value={config.selectionShortcut}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          selectionShortcut: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                      截图翻译快捷键
                    </span>
                    <input
                      value={config.screenshotShortcut}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          screenshotShortcut: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                    />
                  </label>
                </div>
              </section>

              {/* 默认翻译设置 */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  默认翻译偏好
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                      默认文本引擎
                    </span>
                    <select
                      value={config.textEngine}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          textEngine: e.target.value as AppConfig["textEngine"],
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100"
                    >
                      <option value="google" className="bg-white dark:bg-[#18181b]">Google 免费</option>
                      <option value="mymemory" className="bg-white dark:bg-[#18181b]">MyMemory 免费</option>
                      <option value="openai" className="bg-white dark:bg-[#18181b]">OpenAI 兼容</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                      默认源语言
                    </span>
                    <select
                      value={config.sourceLang}
                      onChange={(e) =>
                        setConfig({ ...config, sourceLang: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100"
                    >
                      {SOURCE_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="bg-white dark:bg-[#18181b]">
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                      默认目标语言
                    </span>
                    <select
                      value={config.targetLang}
                      onChange={(e) =>
                        setConfig({ ...config, targetLang: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100"
                    >
                      {TARGET_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="bg-white dark:bg-[#18181b]">
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-4">
                  <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                    划词触发行为
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfig({ ...config, selectionMode: "toolbar" })
                      }
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        config.selectionMode === "toolbar"
                          ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-white/20"
                      }`}
                    >
                      <div className="font-medium">弹出动作条（翻译 / 复制）</div>
                      <div className="mt-0.5 text-[11px] opacity-75">
                        在鼠标上方显示深色胶囊条，按需选择
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig({ ...config, selectionMode: "popup" })
                      }
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        config.selectionMode === "popup"
                          ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-white/20"
                      }`}
                    >
                      <div className="font-medium">直接弹出翻译结果</div>
                      <div className="mt-0.5 text-[11px] opacity-75">
                        跳过动作条，立即翻译并展示结果卡片
                      </div>
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 text-xs text-slate-600 dark:text-neutral-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoSelectionToolbar}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          autoSelectionToolbar: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    鼠标划词松开 / 双击选词后自动弹出悬浮动作条（免快捷键）
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoCopyResult}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          autoCopyResult: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    翻译完成后自动复制译文到剪贴板
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.hidePopupOnBlur}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          hidePopupOnBlur: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    划词悬浮窗失去焦点时自动隐藏（未钉住状态）
                  </label>
                </div>
              </section>

              {/* 截图 OCR 配置 */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    截图 OCR 识别方案
                  </h2>
                </div>
                <p className="mb-3 text-xs text-slate-400 dark:text-neutral-500">
                  默认使用 Windows 系统自带离线 OCR，免 Key 即开即用；也可切换为 OpenAI 兼容视觉大模型。
                </p>

                <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, ocrEngine: "offline" })}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      config.ocrEngine === "offline"
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-white/20"
                    }`}
                  >
                    <div className="font-medium">Windows 本地离线 OCR（推荐）</div>
                    <div className="mt-0.5 text-[11px] opacity-75">
                      系统自带、离线免 Key、识别后走默认翻译引擎
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, ocrEngine: "vision" })}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      config.ocrEngine === "vision"
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-300"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-white/20"
                    }`}
                  >
                    <div className="font-medium">视觉大模型 OCR（API）</div>
                    <div className="mt-0.5 text-[11px] opacity-75">
                      OpenAI 兼容多模态接口，适合复杂排版
                    </div>
                  </button>
                </div>

                {config.ocrEngine === "vision" ? (
                  <>
                    <div className="mb-4 flex flex-wrap gap-2">
                      {OCR_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          onClick={() =>
                            setConfig({
                              ...config,
                              ocrBaseUrl: preset.baseUrl,
                              ocrModel: preset.model,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                          Base URL
                        </span>
                        <input
                          value={config.ocrBaseUrl}
                          onChange={(e) =>
                            setConfig({ ...config, ocrBaseUrl: e.target.value })
                          }
                          placeholder="https://api.openai.com/v1"
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                        />
                      </label>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                            API Key
                          </span>
                          <input
                            type="password"
                            value={config.ocrApiKey}
                            onChange={(e) =>
                              setConfig({ ...config, ocrApiKey: e.target.value })
                            }
                            placeholder="sk-..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                            视觉模型名称
                          </span>
                          <input
                            value={config.ocrModel}
                            onChange={(e) =>
                              setConfig({ ...config, ocrModel: e.target.value })
                            }
                            placeholder="gpt-4o-mini"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
                          />
                        </label>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block flex-1 min-w-[200px]">
                        <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-neutral-400">
                          离线 OCR 识别语言（系统已安装 {ocrLanguages.length} 个）
                        </span>
                        <select
                          value={config.ocrLang}
                          onChange={(e) =>
                            setConfig({ ...config, ocrLang: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100"
                        >
                          <option value="auto" className="bg-white dark:bg-[#18181b]">
                            自动（优先匹配默认源语言 / 系统语言）
                          </option>
                          {ocrLanguages.map((l) => (
                            <option
                              key={l.tag}
                              value={l.tag}
                              className="bg-white dark:bg-[#18181b]"
                            >
                              {l.displayName} ({l.tag})
                            </option>
                          ))}
                        </select>
                      </label>

                      <button
                        type="button"
                        onClick={loadOcrLanguages}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300"
                      >
                        刷新列表
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          invoke("open_windows_lang_settings_cmd").catch(() => {})
                        }
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        安装更多语言包
                      </button>
                    </div>

                    <p className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3 py-2 text-xs leading-relaxed text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                      Windows 离线 OCR 仅能识别系统已安装的语言包。点击「安装更多语言包」可添加日 / 韩 / 英 / 法 / 德 / 西等离线识别支持；如需多语言混排或超高准确率，可切换上方「视觉大模型 OCR（API）」。
                    </p>
                  </div>
                )}
              </section>

              {/* 保存按钮与状态 */}
              <div className="flex items-center justify-between pb-4">
                <div className="text-xs">
                  {configError && (
                    <span className="text-rose-600">{configError}</span>
                  )}
                  {savedNotice && (
                    <span className="text-emerald-600">{savedNotice}</span>
                  )}
                </div>
                <button
                  onClick={handleSaveConfig}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
                >
                  保存设置
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "about" && (
          <div className="flex h-full flex-col overflow-y-auto p-6">
            <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5">
              {/* 品牌头部卡片 */}
              <section className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#18181b]">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white shadow-lg shadow-indigo-500/25">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-neutral-100">
                  Yikra 译卡
                </h2>
                <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  版本 v{appVersion}
                </p>
                <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                  一款轻量、安静的桌面划词、截图编辑打码与离线 OCR 翻译软件。不抢输入框焦点，剪贴板零哨兵保护，支持签名校验在线热更新。
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-white/10 dark:bg-[#111113]">
                    Tauri v2
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-white/10 dark:bg-[#111113]">
                    React + TypeScript
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-white/10 dark:bg-[#111113]">
                    Windows Offline OCR
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-white/10 dark:bg-[#111113]">
                    Auto-Update
                  </span>
                </div>
              </section>

              {/* 快捷链接卡片 */}
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  onClick={() => handleOpenUrl(GITHUB_ISSUE_URL)}
                  className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-left transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:hover:border-indigo-400/60"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                      <Bug className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                        提交 GitHub Issue
                      </div>
                      <div className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
                        反馈 Bug 或提出新功能建议
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-indigo-500" />
                </button>

                <button
                  onClick={() => handleOpenUrl(GITHUB_REPO_URL)}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                      <Info className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                        GitHub 仓库
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                        查看源码与 Star 支持
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  onClick={() => handleOpenUrl(WEBSITE_URL)}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                      <Globe className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                        产品官网
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                        使用指南、海报与版本动态
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  onClick={() => {
                    setActiveTab("settings");
                    handleCheckUpdate(false);
                  }}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                      <RefreshCw className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                        检查更新
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                        获取最新签名热更新版本
                      </div>
                    </div>
                  </div>
                  <Download className="h-4 w-4 text-slate-400" />
                </button>
              </section>

              <p className="text-center text-[11px] text-slate-400 dark:text-neutral-500">
                © 2026 Mrooze-zeng · Open Source
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
