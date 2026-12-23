import { Check, Copy, History, Search, Trash2 } from "lucide-react";
import { HistoryItem } from "../types";
import { useI18n } from "../i18n";
import { getEngineLabel, getLanguageLabel } from "../utils/languages";

interface HistoryTabProps {
  history: HistoryItem[];
  filteredHistory: HistoryItem[];
  query: string;
  copiedId: string | null;
  onQueryChange: (q: string) => void;
  onClearAll: () => void;
  onCopy: (text: string, id: string) => void;
  onDelete: (id: string) => void;
}

export default function HistoryTab({
  history,
  filteredHistory,
  query,
  copiedId,
  onQueryChange,
  onClearAll,
  onCopy,
  onDelete,
}: HistoryTabProps) {
  const { t } = useI18n();

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t("history_search")}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 shadow-sm outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
        </div>
        {history.length > 0 && (
          <button
            onClick={onClearAll}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("history_clear")}
          </button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {filteredHistory.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/60 text-sm text-slate-400 dark:border-white/10 dark:bg-[#18181b]/60 dark:text-neutral-500">
            <History className="mb-2 h-8 w-8 text-slate-300 dark:text-neutral-600" />
            {t("history_empty")}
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
                      ? t("history_mode_selection")
                      : item.mode === "screenshot"
                      ? t("history_mode_screenshot")
                      : t("history_mode_manual")}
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
                    onClick={() => onCopy(item.translatedText, item.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                    title={t("history_copy_result")}
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    onClick={() => onDelete(item.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title={t("history_delete")}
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
  );
}
