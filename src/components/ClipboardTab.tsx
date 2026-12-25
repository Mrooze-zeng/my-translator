import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Check,
  ClipboardList,
  Copy,
  Image as ImageIcon,
  Languages,
  Pause,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { ClipboardHistoryItem } from "../types";
import { useI18n } from "../i18n";

interface ClipboardTabProps {
  items: ClipboardHistoryItem[];
  enabled: boolean;
  onToggleEnabled: (next: boolean) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onTranslateText: (text: string) => void;
}

type FilterKind = "all" | "text" | "image";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ClipboardImagePreview({ id, alt }: { id: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    invoke<string>("get_clipboard_item_image_cmd", { id })
      .then((dataUrl) => {
        if (active) setSrc(dataUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);

  if (!src) {
    return (
      <div className="flex h-24 w-40 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-500">
        <ImageIcon className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="max-h-40 max-w-full rounded-xl border border-slate-200/80 object-contain bg-slate-100 dark:border-white/10 dark:bg-[#111113]"
    />
  );
}

export default function ClipboardTab({
  items,
  enabled,
  onToggleEnabled,
  onDelete,
  onClearAll,
  onTranslateText,
}: ClipboardTabProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.kind !== filter) return false;
      if (!q) return true;
      if (item.kind === "text") {
        return item.text.toLowerCase().includes(q);
      }
      return (
        `${item.width}x${item.height}`.includes(q) ||
        item.createdAt.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  const handleRestore = async (item: ClipboardHistoryItem) => {
    try {
      await invoke("restore_clipboard_item_cmd", { id: item.id });
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === item.id ? null : cur));
      }, 1200);
    } catch {
      // noop
    }
  };

  return (
    <div className="flex h-full flex-col p-6">
      {/* 顶部工具栏 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("clip_search")}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 shadow-sm outline-none focus:border-indigo-400 select-text dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs dark:border-white/10 dark:bg-[#18181b]">
            {(
              [
                { id: "all", label: t("clip_filter_all") },
                { id: "text", label: t("clip_filter_text") },
                { id: "image", label: t("clip_filter_image") },
              ] as { id: FilterKind; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  filter === opt.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-white/10"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onToggleEnabled(!enabled)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              enabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-400"
            }`}
          >
            {enabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {enabled ? t("clip_pause") : t("clip_resume")}
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-white/10 dark:bg-[#18181b] dark:text-neutral-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("history_clear")}
            </button>
          )}
        </div>
      </div>

      {/* 历史记录列表 */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {filteredItems.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/60 text-sm text-slate-400 dark:border-white/10 dark:bg-[#18181b]/60 dark:text-neutral-500">
            <ClipboardList className="mb-2 h-8 w-8 text-slate-300 dark:text-neutral-600" />
            {t("clip_empty")}
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-indigo-200 dark:border-white/10 dark:bg-[#18181b] dark:hover:border-indigo-500/40"
            >
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-neutral-500">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-medium ${
                      item.kind === "image"
                        ? "bg-sky-50 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300"
                        : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
                    }`}
                  >
                    {item.kind === "image" ? t("clip_filter_image") : t("clip_filter_text")}
                  </span>
                  {item.kind === "text" ? (
                    <span>{t("chars_count", { count: item.charCount })}</span>
                  ) : (
                    <span>
                      {item.width} × {item.height} · {formatBytes(item.fileSizeBytes)}
                    </span>
                  )}
                  <span>{item.createdAt}</span>
                </div>

                <div className="flex items-center gap-1">
                  {item.kind === "text" && (
                    <button
                      type="button"
                      onClick={() => onTranslateText(item.text)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-300"
                      title={t("clip_send_translate")}
                    >
                      <Languages className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRestore(item)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-white/10"
                    title={t("copy")}
                  >
                    {copiedId === item.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                    title={t("history_delete")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {item.kind === "text" ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 line-clamp-4 select-text dark:text-neutral-100">
                  {item.text}
                </p>
              ) : (
                <ClipboardImagePreview id={item.id} alt={`${item.width}x${item.height}`} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
