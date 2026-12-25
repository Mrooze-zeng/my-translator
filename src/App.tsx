import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import MainWindow from "./components/MainWindow";
import SelectionToolbar from "./components/SelectionToolbar";
import TranslatorPopup from "./components/TranslatorPopup";
import ScreenshotOverlay from "./components/ScreenshotOverlay";
import ClipboardPopup from "./components/ClipboardPopup";
import { useThemeSync } from "./hooks/useTheme";

export default function App() {
  const [windowLabel, setWindowLabel] = useState<string>("main");
  useThemeSync();

  useEffect(() => {
    try {
      const paramView = new URLSearchParams(window.location.search).get("view");
      if (
        paramView === "toolbar" ||
        paramView === "popup" ||
        paramView === "main" ||
        paramView === "clipboard_popup"
      ) {
        setWindowLabel(paramView);
        return;
      }
      const win = getCurrentWindow();
      setWindowLabel(win.label);
    } catch {
      // 在普通浏览器预览时默认展示主窗口
      setWindowLabel("main");
    }
  }, []);

  const isShowcase =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("showcase") === "1";

  if (windowLabel === "toolbar") {
    if (isShowcase) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-200/70 dark:bg-[#0d0d0f]">
          <div className="h-[42px] w-[116px] shadow-xl rounded-[12px]">
            <SelectionToolbar />
          </div>
        </div>
      );
    }
    return <SelectionToolbar />;
  }

  if (windowLabel === "popup") {
    if (isShowcase) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-200/70 dark:bg-[#0d0d0f]">
          <div className="h-[420px] w-[440px]">
            <TranslatorPopup />
          </div>
        </div>
      );
    }
    return <TranslatorPopup />;
  }

  if (windowLabel === "clipboard_popup") {
    return <ClipboardPopup />;
  }

  if (windowLabel === "screenshot") {
    return <ScreenshotOverlay />;
  }

  return <MainWindow />;
}
