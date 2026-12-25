import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

const MAX_CACHE_SIZE = 40;
const imageCache = new Map<string, string>();

function setCached(id: string, url: string) {
  if (imageCache.has(id)) {
    imageCache.delete(id);
  }
  imageCache.set(id, url);
  if (imageCache.size > MAX_CACHE_SIZE) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey !== undefined) {
      imageCache.delete(oldestKey);
    }
  }
}

export function evictClipboardImageCache(id: string) {
  imageCache.delete(id);
}

export function clearClipboardImageCache() {
  imageCache.clear();
}

/**
 * 带 LRU 内存缓存的剪贴板图片加载 Hook，避免列表滚动或窗口切换时重复走 IPC / Base64 编码。
 */
export function useClipboardImage(id: string): string | null {
  const [src, setSrc] = useState<string | null>(() => imageCache.get(id) ?? null);

  useEffect(() => {
    const hit = imageCache.get(id);
    if (hit) {
      // 命中后移至末尾保持 LRU 顺序
      setCached(id, hit);
      setSrc(hit);
      return;
    }

    let active = true;
    invoke<string>("get_clipboard_item_image_cmd", { id })
      .then((dataUrl) => {
        setCached(id, dataUrl);
        if (active) setSrc(dataUrl);
      })
      .catch(() => {
        if (active) setSrc(null);
      });

    return () => {
      active = false;
    };
  }, [id]);

  return src;
}
