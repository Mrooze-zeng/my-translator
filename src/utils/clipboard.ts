import { ClipboardHistoryItem } from "../types";

export type ClipboardFilter = "all" | "text" | "image";

export function filterClipboardItems(
  items: ClipboardHistoryItem[],
  filter: ClipboardFilter,
  query: string
): ClipboardHistoryItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (filter !== "all" && item.kind !== filter) return false;
    if (!q) return true;
    if (item.kind === "text") {
      return item.text.toLowerCase().includes(q);
    }
    return `${item.width}x${item.height}`.includes(q) || item.createdAt.toLowerCase().includes(q);
  });
}
