import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import MainWindow from "./components/MainWindow";
import SelectionToolbar from "./components/SelectionToolbar";
import TranslatorPopup from "./components/TranslatorPopup";
import ScreenshotOverlay from "./components/ScreenshotOverlay";
import { useThemeSync } from "./hooks/useTheme";

export default function App() {
  const [windowLabel, setWindowLabel] = useState<string>("main");
  useThemeSync();

  useEffect(() => {
    try {
      const win = getCurrentWindow();
      setWindowLabel(win.label);
    } catch {
      // 在普通浏览器预览时默认展示主窗口
      setWindowLabel("main");
    }
  }, []);

  if (windowLabel === "toolbar") {
    return <SelectionToolbar />;
  }

  if (windowLabel === "popup") {
    return <TranslatorPopup />;
  }

  if (windowLabel === "screenshot") {
    return <ScreenshotOverlay />;
  }

  return <MainWindow />;
}
