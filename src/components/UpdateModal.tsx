import { Download, Loader2, X } from "lucide-react";
import { Update } from "@tauri-apps/plugin-updater";
import BrandLogo from "./BrandLogo";
import { UpdateStatus } from "../hooks/useUpdater";

interface UpdateModalProps {
  open: boolean;
  currentVersion: string;
  update: Update | null;
  status: UpdateStatus;
  progress: number;
  message: string | null;
  onDismiss: () => void;
  onInstall: () => void;
}

export default function UpdateModal({
  open,
  currentVersion,
  update,
  status,
  progress,
  message,
  onDismiss,
  onInstall,
}: UpdateModalProps) {
  if (!open || !update) return null;

  const isDownloading = status === "downloading";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#18181b]">
        {!isDownloading && (
          <button
            type="button"
            onClick={onDismiss}
            title="本版本不再提醒"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-center gap-3.5">
          <BrandLogo className="h-12 w-12 shrink-0 rounded-xl shadow-md shadow-indigo-500/20" />
          <div>
            <h3
              id="update-modal-title"
              className="text-base font-bold text-slate-900 dark:text-neutral-100"
            >
              发现新版本 v{update.version}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
              当前版本 v{currentVersion} · 已通过签名校验准备就绪
            </p>
          </div>
        </div>

        <div className="mt-4 max-h-40 overflow-y-auto rounded-xl border border-slate-200/70 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 whitespace-pre-wrap dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300">
          {update.body?.trim() || "优化使用体验并修复已知问题，建议升级至最新版本。"}
        </div>

        {isDownloading && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] text-slate-500 dark:text-neutral-400">
              <span>{message || "正在下载更新包…"}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {status === "error" && message && (
          <p className="mt-3 text-xs text-rose-500">{message}</p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isDownloading}
            onClick={onDismiss}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-300 dark:hover:bg-white/10"
          >
            稍后提醒（本版本不再弹出）
          </button>
          <button
            type="button"
            disabled={isDownloading}
            onClick={onInstall}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {isDownloading ? "下载更新中…" : "立即更新并重启"}
          </button>
        </div>
      </div>
    </div>
  );
}
