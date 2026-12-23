import { Bug, Download, ExternalLink, Globe, Info, RefreshCw } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { GITHUB_ISSUE_URL, GITHUB_REPO_URL, WEBSITE_URL } from "../constants/links";
import { useI18n } from "../i18n";

interface AboutTabProps {
  appVersion: string;
  onOpenUrl: (url: string) => void;
  onCheckUpdate: () => void;
}

export default function AboutTab({
  appVersion,
  onOpenUrl,
  onCheckUpdate,
}: AboutTabProps) {
  const { t } = useI18n();
  return (
    <div className="flex h-full flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5">
        {/* 品牌头部卡片 */}
        <section className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm dark:border-white/10 dark:bg-[#18181b]">
          <BrandLogo className="mb-4 h-16 w-16 rounded-2xl shadow-lg shadow-indigo-500/25" />
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-neutral-100">
            轻译 · Light Translator
          </h2>
          <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            版本 v{appVersion}
          </p>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
            {t("about_desc")}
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
            onClick={() => onOpenUrl(GITHUB_ISSUE_URL)}
            className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-4 text-left transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:hover:border-indigo-400/60"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Bug className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                  {t("about_issue_title")}
                </div>
                <div className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
                  {t("about_issue_desc")}
                </div>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-indigo-500" />
          </button>

          <button
            onClick={() => onOpenUrl(GITHUB_REPO_URL)}
            className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                <Info className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                  {t("about_repo_title")}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                  {t("about_repo_desc")}
                </div>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-slate-400" />
          </button>

          <button
            onClick={() => onOpenUrl(WEBSITE_URL)}
            className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                  {t("about_site_title")}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                  {t("about_site_desc")}
                </div>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-slate-400" />
          </button>

          <button
            onClick={onCheckUpdate}
            className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition hover:border-slate-300 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-white/25"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-neutral-200">
                <RefreshCw className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-neutral-100">
                  {t("about_update_title")}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-neutral-500">
                  {t("about_update_desc")}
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
  );
}
