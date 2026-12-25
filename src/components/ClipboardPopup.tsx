import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ClipboardList, GripHorizontal, Search, Trash2, X } from "lucide-react";
import { ClipboardHistoryItem } from "../types";
import { useI18n } from "../i18n";
import { evictClipboardImageCache } from "../hooks/useClipboardImage";
import ClipboardThumb from "./ClipboardThumb";

type FilterKind = "all" | "text" | "image";

export default function ClipboardPopup() {
  const { t } = useI18n();
  const [items, setItems] = useState<ClipboardHistoryItem[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blurTimerRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const clearBlurTimer = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  const handleStartDrag = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, textarea, select, a")) return;
    draggingRef.current = true;
    clearBlurTimer();
    getCurrentWindow()
      .startDragging()
      .catch(() => {})
      .finally(() => {
        window.setTimeout(() => {
          draggingRef.current = false;
        }, 180);
      });
  };

  const loadItems = () => {
    invoke<ClipboardHistoryItem[]>("get_clipboard_history_cmd")
      .then((list) => setItems(list || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadItems();
    inputRef.current?.focus();

    let unlistenUpdate: (() => void) | undefined;
    let unlistenFocus: (() => void) | undefined;

    listen<ClipboardHistoryItem[]>("clipboard-history-updated", (event) => {
      setItems(event.payload || []);
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    try {
      const win = getCurrentWindow();
      win
        .onFocusChanged(({ payload: focused }) => {
          if (focused) {
            clearBlurTimer();
            setQuery("");
            setSelectedIdx(0);
            loadItems();
            window.setTimeout(() => inputRef.current?.focus(), 20);
          } else {
            clearBlurTimer();
            blurTimerRef.current = window.setTimeout(async () => {
              blurTimerRef.current = null;
              if (draggingRef.current) return;
              try {
                const stillFocused = await win.isFocused();
                if (!stillFocused) {
                  await invoke("hide_clipboard_popup_cmd");
                }
              } catch {
                invoke("hide_clipboard_popup_cmd").catch(() => {});
              }
            }, 120);
          }
        })
        .then((fn) => {
          unlistenFocus = fn;
        });
    } catch {
      // noop
    }

    return () => {
      clearBlurTimer();
      if (unlistenUpdate) unlistenUpdate();
      if (unlistenFocus) unlistenFocus();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.kind !== filter) return false;
      if (!q) return true;
      if (item.kind === "text") return item.text.toLowerCase().includes(q);
      return `${item.width}x${item.height}`.includes(q) || item.createdAt.includes(q);
    });
  }, [items, filter, query]);

  useEffect(() => {
    if (selectedIdx >= filtered.length) {
      setSelectedIdx(Math.max(0, filtered.length - 1));
    } else {
      itemRefs.current[selectedIdx]?.scrollIntoView({ block: "nearest" });
    }
  }, [filtered.length, selectedIdx]);

  const handlePaste = (id: string) => {
    invoke("paste_clipboard_item_cmd", { id }).catch(() => {});
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const next = await invoke<ClipboardHistoryItem[]>("remove_clipboard_item_cmd", { id });
      evictClipboardImageCache(id);
      setItems(next || []);
    } catch {
      // noop
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      invoke("hide_clipboard_popup_cmd").catch(() => {});
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      handlePaste(filtered[selectedIdx].id);
    }
  };

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden rounded-2xl border border-black/10 bg-white/95 text-slate-800 shadow-2xl backdrop-blur-xl select-none dark:border-white/15 dark:bg-[#18181b]/95 dark:text-neutral-100"
      onKeyDown={handleKeyDown}
    >
      {/* 头部标题与搜索框 */}
      <div className="border-b border-black/5 px-3 pt-2.5 pb-2.5 dark:border-white/10">
        <div
          data-tauri-drag-region
          onMouseDown={handleStartDrag}
          className="mb-2 flex cursor-move items-center justify-between"
        >
          <div className="pointer-events-none flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-200">
            <ClipboardList className="h-3.5 w-3.5 text-indigo-500" />
            {t("nav_clipboard")}
          </div>
          <GripHorizontal className="pointer-events-none h-3.5 w-3.5 text-slate-300 dark:text-neutral-600" />
          <button
            type="button"
            onClick={() => invoke("hide_clipboard_popup_cmd").catch(() => {})}
            className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-neutral-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder={t("clip_search")}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-[#111113] dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
        </div>

        <div className="mt-2 flex items-center gap-1 text-[11px]">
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
              onClick={() => {
                setFilter(opt.id);
                setSelectedIdx(0);
              }}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                filter === opt.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-white/10"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 列表 */}
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-xs text-slate-400 dark:text-neutral-500">
            <ClipboardList className="mb-1.5 h-6 w-6 opacity-40" />
            {t("clip_empty")}
          </div>
        ) : (
          filtered.map((item, idx) => {
            const active = idx === selectedIdx;
            return (
              <div
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => handlePaste(item.id)}
                className={`group flex cursor-pointer items-start justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                  active
                    ? "border-indigo-300 bg-indigo-50/90 dark:border-indigo-500/50 dark:bg-indigo-500/20"
                    : "border-transparent hover:bg-slate-100/80 dark:hover:bg-white/5"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {item.kind === "text" ? (
                    <p className="line-clamp-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-neutral-100">
                      {item.text}
                    </p>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <ClipboardThumb
                        id={item.id}
                        alt={`${item.width}x${item.height}`}
                        variant="popup"
                      />
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        {item.width} × {item.height}
                      </div>
                    </div>
                  )}
                  <div className="mt-1 text-[10px] text-slate-400 dark:text-neutral-500">
                    {item.createdAt}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDelete(e, item.id)}
                  className="shrink-0 rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                  title={t("history_delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* 底部快捷键提示（支持拖拽移动窗口） */}
      <div
        data-tauri-drag-region
        onMouseDown={handleStartDrag}
        className="flex cursor-move items-center justify-between border-t border-black/5 px-3 py-1.5 text-[10px] text-slate-400 dark:border-white/10 dark:text-neutral-500"
      >
        <span className="pointer-events-none">↑↓ · Enter · Esc</span>
        <span className="pointer-events-none">{filtered.length}</span>
      </div>
    </div>
  );
}
