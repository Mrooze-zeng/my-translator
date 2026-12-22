import { MouseEvent, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { CapturedScreen } from "../types";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export default function ScreenshotOverlay() {
  const [screen, setScreen] = useState<CapturedScreen | null>(null);
  const [dragging, setDragging] = useState(false);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<CapturedScreen>("screenshot-captured", (event) => {
      setScreen(event.payload);
      setDragging(false);
      setStart(null);
      setRect(null);
    }).then((fn) => {
      unlisten = fn;
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setScreen(null);
        setRect(null);
        invoke("cancel_screenshot_cmd").catch(() => {});
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (unlisten) unlisten();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleCancel = () => {
    setScreen(null);
    setRect(null);
    setDragging(false);
    invoke("cancel_screenshot_cmd").catch(() => {});
  };

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      handleCancel();
      return;
    }
    if (e.button !== 0) return;
    setDragging(true);
    setStart({ x: e.clientX, y: e.clientY });
    setRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!dragging || !start) return;
    const x = Math.min(start.x, e.clientX);
    const y = Math.min(start.y, e.clientY);
    const w = Math.abs(e.clientX - start.x);
    const h = Math.abs(e.clientY - start.y);
    setRect({ x, y, w, h });
  };

  const handleMouseUp = async () => {
    if (!dragging) return;
    setDragging(false);

    if (!rect || rect.w < 10 || rect.h < 10 || !screen) {
      setRect(null);
      return;
    }

    // 换算逻辑窗口坐标到截图真实像素坐标
    const scaleX = screen.width / window.innerWidth;
    const scaleY = screen.height / window.innerHeight;

    const px = Math.round(rect.x * scaleX);
    const py = Math.round(rect.y * scaleY);
    const pw = Math.round(rect.w * scaleX);
    const ph = Math.round(rect.h * scaleY);

    setScreen(null);
    setRect(null);

    try {
      await invoke("submit_screenshot_region", {
        x: px,
        y: py,
        width: pw,
        height: ph,
      });
    } catch {
      invoke("cancel_screenshot_cmd").catch(() => {});
    }
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden cursor-crosshair select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={(e) => {
        e.preventDefault();
        handleCancel();
      }}
    >
      {/* 底层全屏快照 */}
      {screen && (
        <img
          src={screen.dataUrl}
          alt="screenshot"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
        />
      )}

      {/* 半透明暗色遮罩 */}
      {!rect && (
        <div className="pointer-events-none absolute inset-0 bg-slate-950/35" />
      )}

      {/* 顶部操作提示 */}
      <div className="pointer-events-none fixed left-1/2 top-5 -translate-x-1/2 rounded-full bg-slate-900/80 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-sm">
        拖动鼠标框选要翻译的区域 · 右键或 Esc 取消
      </div>

      {/* 框选亮区（通过超大 box-shadow 实现四周暗化镂空效果） */}
      {rect && rect.w > 0 && rect.h > 0 && (
        <div
          className="pointer-events-none absolute border-2 border-indigo-400"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
            boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.45)",
          }}
        >
          <div className="absolute -top-6 left-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[11px] font-medium text-white shadow">
            {Math.round(rect.w)} × {Math.round(rect.h)}
          </div>
        </div>
      )}
    </div>
  );
}
