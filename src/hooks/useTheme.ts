import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AppConfig, ThemeMode } from "../types";

export function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  root.classList.toggle("dark", isDark);
}

/**
 * 在所有窗口中初始化并实时同步主题（支持跟随系统自动切换）。
 */
export function useThemeSync() {
  useEffect(() => {
    let currentMode: ThemeMode = "system";

    // 支持 URL 参数预览（如 ?theme=dark / ?theme=light），不影响桌面端正常运行
    try {
      const paramTheme = new URLSearchParams(window.location.search).get(
        "theme"
      ) as ThemeMode | null;
      if (
        paramTheme === "light" ||
        paramTheme === "dark" ||
        paramTheme === "system"
      ) {
        currentMode = paramTheme;
        applyTheme(currentMode);
        return;
      }
      const cached = localStorage.getItem("yike-theme") as ThemeMode | null;
      if (cached === "light" || cached === "dark" || cached === "system") {
        currentMode = cached;
      }
    } catch {
      // noop
    }
    applyTheme(currentMode);

    invoke<AppConfig>("get_config")
      .then((cfg) => {
        currentMode = cfg.theme || "system";
        try {
          localStorage.setItem("yike-theme", currentMode);
        } catch {
          // noop
        }
        applyTheme(currentMode);
      })
      .catch(() => {});

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (currentMode === "system") {
        applyTheme("system");
      }
    };
    media.addEventListener("change", handleMediaChange);

    let unlisten: (() => void) | undefined;
    listen<AppConfig>("config-updated", (event) => {
      currentMode = event.payload.theme || "system";
      try {
        localStorage.setItem("yike-theme", currentMode);
      } catch {
        // noop
      }
      applyTheme(currentMode);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      media.removeEventListener("change", handleMediaChange);
      if (unlisten) unlisten();
    };
  }, []);
}
