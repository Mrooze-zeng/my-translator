import { MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  ArrowUpRight,
  Check,
  Circle,
  Copy,
  Download,
  Grid3x3,
  Languages,
  Move,
  Pencil,
  RotateCcw,
  Square,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { CapturedScreen } from "../types";
import { useI18n } from "../i18n";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type ToolType = "move" | "rect" | "ellipse" | "arrow" | "pen" | "mosaic" | "text";

const COLORS = ["#ef4444", "#f97316", "#22c55e", "#3b82f6", "#ffffff"];
const STROKE_SIZES = [
  { id: "sm", stroke: 3, mosaic: 10, font: 22, label: "细" },
  { id: "md", stroke: 5, mosaic: 16, font: 30, label: "中" },
  { id: "lg", stroke: 8, mosaic: 26, font: 40, label: "粗" },
];

export default function ScreenshotOverlay() {
  const { t } = useI18n();
  const [screen, setScreen] = useState<CapturedScreen | null>(null);
  const [phase, setPhase] = useState<"select" | "edit">("select");
  const [selecting, setSelecting] = useState(false);
  const [draggingMove, setDraggingMove] = useState(false);
  const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [canvasKey, setCanvasKey] = useState(0);

  // 编辑工具状态
  const [tool, setTool] = useState<ToolType>("rect");
  const [color, setColor] = useState(COLORS[0]);
  const [sizeIdx, setSizeIdx] = useState(1);
  const [canUndo, setCanUndo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // 文字输入浮层
  const [textInput, setTextInput] = useState<{
    cssX: number;
    cssY: number;
    canvasX: number;
    canvasY: number;
    value: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const drawStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const rectRef = useRef<Rect | null>(null);
  const moveOffsetRef = useRef<{ dx: number; dy: number } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  rectRef.current = rect;

  const showTempNotice = useCallback((msg: string, durationMs = 2600) => {
    setNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const resetBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    setTextInput(null);
    setNotice(null);
    historyRef.current = [];
    setCanUndo(false);
    drawingRef.current = false;
    snapshotRef.current = null;
    setDraggingMove(false);
    moveOffsetRef.current = null;
  }, []);

  const resetAll = useCallback(() => {
    resetBoard();
    setScreen(null);
    setPhase("select");
    setSelecting(false);
    setStartPt(null);
    setRect(null);
    baseImageRef.current = null;
    setCanvasKey((k) => k + 1);
  }, [resetBoard]);

  const handleReselect = useCallback(() => {
    resetBoard();
    setSelecting(false);
    setStartPt(null);
    setRect(null);
    setPhase("select");
    setCanvasKey((k) => k + 1);
  }, [resetBoard]);

  const handleCancel = useCallback(() => {
    resetAll();
    invoke("cancel_screenshot_cmd").catch(() => {});
  }, [resetAll]);

  const pushHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      historyRef.current.push(snap);
      if (historyRef.current.length > 20) historyRef.current.shift();
      setCanUndo(historyRef.current.length > 1);
    } catch {
      // noop
    }
  }, []);

  const handleUndo = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length <= 1) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 1);
  }, []);

  // 监听后端截屏事件
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<CapturedScreen>("screenshot-captured", (event) => {
      resetAll();
      setScreen(event.payload);
      const img = new Image();
      img.onload = () => {
        baseImageRef.current = img;
      };
      img.src = event.payload.dataUrl;
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [resetAll]);

  // 键盘快捷键：Esc 取消，Ctrl+Z 撤销
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (textInput) {
          setTextInput(null);
        } else {
          handleCancel();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && phase === "edit") {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCancel, handleUndo, phase, textInput]);

  // 进入编辑态或移动选区结束后，将选区原图按真实物理像素绘制到 Canvas 并重置历史画板
  useEffect(() => {
    const currentRect = rectRef.current;
    if (phase !== "edit" || !currentRect || !screen || !canvasRef.current || !baseImageRef.current) {
      return;
    }
    const canvas = canvasRef.current;
    const scaleX = screen.width / window.innerWidth;
    const scaleY = screen.height / window.innerHeight;
    const px = Math.round(currentRect.x * scaleX);
    const py = Math.round(currentRect.y * scaleY);
    const pw = Math.max(8, Math.round(currentRect.w * scaleX));
    const ph = Math.max(8, Math.round(currentRect.h * scaleY));

    canvas.width = pw;
    canvas.height = ph;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(baseImageRef.current, px, py, pw, ph, 0, 0, pw, ph);
    historyRef.current = [];
    setCanUndo(false);
    pushHistory();
  }, [phase, screen, canvasKey, pushHistory]);

  // 自动聚焦文字输入框
  useEffect(() => {
    if (textInput && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [textInput]);

  // -------- 开始移动选区 --------
  const startMoveSelection = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || !rect) return;
    e.stopPropagation();
    setTextInput(null);
    drawingRef.current = false;
    snapshotRef.current = null;
    moveOffsetRef.current = {
      dx: e.clientX - rect.x,
      dy: e.clientY - rect.y,
    };
    setDraggingMove(true);
  };

  // -------- 选区阶段 & 背景重选鼠标事件 --------
  const handleSelectDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      handleCancel();
      return;
    }
    if (e.button !== 0) return;
    if (phase === "edit") {
      // 在编辑态点击遮罩空白处直接重置画板并重新框选
      resetBoard();
      setPhase("select");
    }
    setSelecting(true);
    setStartPt({ x: e.clientX, y: e.clientY });
    setRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };

  const handleSelectMove = (e: MouseEvent<HTMLDivElement>) => {
    if (draggingMove && moveOffsetRef.current) {
      const { dx, dy } = moveOffsetRef.current;
      setRect((prev) => {
        if (!prev) return prev;
        const maxX = Math.max(0, window.innerWidth - prev.w);
        const maxY = Math.max(0, window.innerHeight - prev.h);
        return {
          ...prev,
          x: Math.max(0, Math.min(maxX, e.clientX - dx)),
          y: Math.max(0, Math.min(maxY, e.clientY - dy)),
        };
      });
      return;
    }
    if (phase !== "select" || !selecting || !startPt) return;
    const x = Math.min(startPt.x, e.clientX);
    const y = Math.min(startPt.y, e.clientY);
    const w = Math.abs(e.clientX - startPt.x);
    const h = Math.abs(e.clientY - startPt.y);
    setRect({ x, y, w, h });
  };

  const handleSelectUp = () => {
    if (draggingMove) {
      setDraggingMove(false);
      moveOffsetRef.current = null;
      setCanvasKey((k) => k + 1);
      return;
    }
    if (phase !== "select" || !selecting) return;
    setSelecting(false);
    if (!rect || rect.w < 24 || rect.h < 24 || !screen) {
      setRect(null);
      showTempNotice(t("ss_too_small"));
      return;
    }
    setNotice(null);
    setCanvasKey((k) => k + 1);
    setPhase("edit");
  };

  // -------- 编辑阶段 Canvas 坐标与绘图 --------
  const getCanvasCoords = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, cssX: 0, cssY: 0 };
    const box = canvas.getBoundingClientRect();
    const cssX = e.clientX - box.left;
    const cssY = e.clientY - box.top;
    return {
      x: (cssX / box.width) * canvas.width,
      y: (cssY / box.height) * canvas.height,
      cssX,
      cssY,
    };
  };

  const applyMosaicBrush = (ctx: CanvasRenderingContext2D, cx: number, cy: number, blockSize: number) => {
    const canvas = ctx.canvas;
    const radius = blockSize * 1.4;
    const x0 = Math.max(0, Math.floor((cx - radius) / blockSize) * blockSize);
    const y0 = Math.max(0, Math.floor((cy - radius) / blockSize) * blockSize);
    const x1 = Math.min(canvas.width, cx + radius);
    const y1 = Math.min(canvas.height, cy + radius);

    for (let y = y0; y < y1; y += blockSize) {
      for (let x = x0; x < x1; x += blockSize) {
        const w = Math.min(blockSize, canvas.width - x);
        const h = Math.min(blockSize, canvas.height - y);
        if (w <= 0 || h <= 0) continue;
        const sample = ctx.getImageData(
          x + Math.floor(w / 2),
          y + Math.floor(h / 2),
          1,
          1
        ).data;
        ctx.fillStyle = `rgb(${sample[0]}, ${sample[1]}, ${sample[2]})`;
        ctx.fillRect(x, y, w, h);
      }
    }
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lineW: number
  ) => {
    const headLen = Math.max(14, lineW * 4);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  };

  const commitText = () => {
    if (!textInput || !canvasRef.current) {
      setTextInput(null);
      return;
    }
    const val = textInput.value.trim();
    if (val) {
      const ctx = canvasRef.current.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        const fontSize = STROKE_SIZES[sizeIdx].font;
        ctx.font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
        ctx.fillStyle = color;
        ctx.textBaseline = "top";
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = 4;
        ctx.fillText(val, textInput.canvasX, textInput.canvasY);
        ctx.shadowBlur = 0;
        pushHistory();
      }
    }
    setTextInput(null);
  };

  const handleCanvasDown = (e: MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2) {
      handleCancel();
      return;
    }
    if (e.button !== 0 || !canvasRef.current) return;

    if (tool === "move") {
      startMoveSelection(e);
      return;
    }

    e.stopPropagation();
    const { x, y, cssX, cssY } = getCanvasCoords(e);

    if (tool === "text") {
      if (textInput) commitText();
      setTextInput({ cssX, cssY, canvasX: x, canvasY: y, value: "" });
      return;
    }

    const ctx = canvasRef.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctxRef.current = ctx;

    drawingRef.current = true;
    drawStartRef.current = { x, y };
    snapshotRef.current = ctx.getImageData(
      0,
      0,
      canvasRef.current.width,
      canvasRef.current.height
    );

    const sz = STROKE_SIZES[sizeIdx];
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = sz.stroke;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "pen") {
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (tool === "mosaic") {
      applyMosaicBrush(ctx, x, y, sz.mosaic);
    }
  };

  const handleCanvasMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = ctxRef.current || canvasRef.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const { x, y } = getCanvasCoords(e);
    const { x: sx, y: sy } = drawStartRef.current;
    const sz = STROKE_SIZES[sizeIdx];

    if (tool === "pen") {
      ctx.lineTo(x, y);
      ctx.stroke();
      return;
    }

    if (tool === "mosaic") {
      applyMosaicBrush(ctx, x, y, sz.mosaic);
      return;
    }

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = sz.stroke;

    if (tool === "rect") {
      ctx.strokeRect(sx, sy, x - sx, y - sy);
    } else if (tool === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(
        (sx + x) / 2,
        (sy + y) / 2,
        Math.abs(x - sx) / 2,
        Math.abs(y - sy) / 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    } else if (tool === "arrow") {
      drawArrow(ctx, sx, sy, x, y, sz.stroke);
    }
  };

  const handleCanvasUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    snapshotRef.current = null;
    pushHistory();
  };

  // -------- 输出操作：翻译 / 复制 / 保存 --------
  const exportDataUrl = () => {
    if (textInput) commitText();
    return canvasRef.current ? canvasRef.current.toDataURL("image/png") : "";
  };

  const handleTranslateAction = async () => {
    const dataUrl = exportDataUrl();
    if (!dataUrl) return;
    resetAll();
    try {
      await invoke("submit_screenshot_image_cmd", { imageBase64: dataUrl });
    } catch {
      invoke("cancel_screenshot_cmd").catch(() => {});
    }
  };

  const handleCopyAction = async () => {
    const dataUrl = exportDataUrl();
    if (!dataUrl) return;
    try {
      await invoke("copy_edited_screenshot_cmd", { imageBase64: dataUrl });
      resetAll();
    } catch (err) {
      setNotice(`复制失败: ${String(err)}`);
    }
  };

  const handleSaveAction = async () => {
    const dataUrl = exportDataUrl();
    if (!dataUrl) return;
    try {
      await invoke<string>("save_edited_screenshot_cmd", { imageBase64: dataUrl });
      resetAll();
    } catch (err) {
      setNotice(`保存失败: ${String(err)}`);
    }
  };

  // 计算编辑工具条位置（优先在选区下方，空间不足则贴在选区上方或内部底部）
  const toolbarStyle = rect
    ? {
        left: Math.min(
          Math.max(12, rect.x + rect.w - 670),
          Math.max(12, window.innerWidth - 710)
        ),
        top:
          rect.y + rect.h + 56 < window.innerHeight
            ? rect.y + rect.h + 10
            : Math.max(12, rect.y - 54),
      }
    : undefined;

  const toolItems: { id: ToolType; icon: typeof Square; title: string }[] = [
    { id: "move", icon: Move, title: "移动选区位置" },
    { id: "rect", icon: Square, title: "矩形框" },
    { id: "ellipse", icon: Circle, title: "圆形 / 椭圆" },
    { id: "arrow", icon: ArrowUpRight, title: "箭头标注" },
    { id: "pen", icon: Pencil, title: "画笔涂鸦" },
    { id: "mosaic", icon: Grid3x3, title: "马赛克打码" },
    { id: "text", icon: Type, title: "文字批注" },
  ];

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden select-none ${
        phase === "select" ? "cursor-crosshair" : "cursor-default"
      }`}
      onMouseDown={handleSelectDown}
      onMouseMove={handleSelectMove}
      onMouseUp={handleSelectUp}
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

      {/* 尚未框选时的半透明遮罩 */}
      {!rect && (
        <div className="pointer-events-none absolute inset-0 bg-slate-950/35" />
      )}

      {/* 顶部操作提示 */}
      {phase === "select" && (
        <div className="pointer-events-none fixed left-1/2 top-5 -translate-x-1/2 rounded-full bg-slate-900/80 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-sm">
          {t("ss_tip")}
        </div>
      )}

      {/* 框选区域（编辑态挂载高清 Canvas） */}
      {rect && rect.w > 0 && rect.h > 0 && (
        <div
          onMouseDown={(e) => {
            if (phase === "edit") {
              startMoveSelection(e);
            }
          }}
          className={`absolute border-2 border-indigo-400 ${
            phase === "edit" ? "cursor-move" : ""
          }`}
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
            boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.5)",
          }}
        >
          <div
            onMouseDown={(e) => {
              if (phase === "edit") {
                startMoveSelection(e);
              }
            }}
            title={phase === "edit" ? t("ss_move_tip") : undefined}
            className={`absolute flex items-center gap-1 rounded bg-indigo-600/90 px-1.5 py-0.5 text-[11px] font-medium text-white shadow backdrop-blur-sm ${
              rect.y >= 34
                ? "-top-7 left-0"
                : rect.y + rect.h + 32 < window.innerHeight
                ? "-bottom-7 left-0"
                : "right-1.5 top-1.5 bg-slate-900/75"
            } ${phase === "edit" ? "cursor-move" : "pointer-events-none"}`}
          >
            {phase === "edit" && <Move className="h-2.5 w-2.5 opacity-85" />}
            {Math.round(rect.w)} × {Math.round(rect.h)}
          </div>

          {phase === "edit" && (
            <>
              <canvas
                ref={canvasRef}
                onMouseDown={handleCanvasDown}
                onMouseMove={handleCanvasMove}
                onMouseUp={handleCanvasUp}
                onMouseLeave={handleCanvasUp}
                className={`block h-full w-full ${
                  tool === "move" ? "cursor-move" : "cursor-crosshair"
                } ${draggingMove ? "pointer-events-none opacity-0" : ""}`}
              />
              {textInput && (
                <input
                  ref={textInputRef}
                  value={textInput.value}
                  onChange={(e) =>
                    setTextInput({ ...textInput, value: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitText();
                    if (e.key === "Escape") setTextInput(null);
                  }}
                  onBlur={commitText}
                  placeholder="输入批注…"
                  style={{
                    left: textInput.cssX,
                    top: textInput.cssY,
                    color,
                  }}
                  className="absolute min-w-[120px] rounded border border-indigo-400 bg-black/55 px-1.5 py-0.5 text-sm font-medium outline-none backdrop-blur-sm"
                />
              )}
            </>
          )}
        </div>
      )}

      {/* 编辑态深色毛玻璃工具条 */}
      {phase === "edit" && rect && (
        <div
          style={toolbarStyle}
          onMouseDown={(e) => e.stopPropagation()}
          className="fixed z-20 flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-[#18181b]/95 px-2 py-1.5 text-white shadow-2xl backdrop-blur-md"
        >
          {toolItems.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                onClick={() => {
                  if (textInput) commitText();
                  setTool(item.id);
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "text-neutral-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}

          <div className="mx-1 h-4 w-px bg-white/15" />

          {/* 颜色 */}
          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                title="颜色"
                onClick={() => setColor(c)}
                className={`h-4 w-4 rounded-full border transition ${
                  color === c ? "scale-125 border-white" : "border-white/25"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="mx-1 h-4 w-px bg-white/15" />

          {/* 粗细/马赛克粒度 */}
          <div className="flex items-center gap-0.5">
            {STROKE_SIZES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSizeIdx(idx)}
                className={`rounded px-1.5 py-0.5 text-[11px] transition ${
                  sizeIdx === idx
                    ? "bg-white/20 text-white"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title="撤销 (Ctrl+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleReselect}
            title={t("ss_reselect_tip")}
            className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-neutral-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("ss_reselect")}
          </button>

          <div className="mx-1 h-4 w-px bg-white/15" />

          {/* 输出操作 */}
          <button
            type="button"
            onClick={handleTranslateAction}
            title="OCR 并翻译"
            className="flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-xs font-medium text-white transition hover:bg-indigo-700"
          >
            <Languages className="h-3.5 w-3.5" />
            {t("ss_translate")}
          </button>
          <button
            type="button"
            onClick={handleCopyAction}
            title="复制图片到剪贴板"
            className="flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white transition hover:bg-white/20"
          >
            <Copy className="h-3.5 w-3.5" />
            {t("ss_copy")}
          </button>
          <button
            type="button"
            onClick={handleSaveAction}
            title="保存为 PNG 图片"
            className="flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white transition hover:bg-white/20"
          >
            <Download className="h-3.5 w-3.5" />
            {t("ss_save")}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            title="取消 (Esc)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-rose-500/20 hover:text-rose-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 异常提示 */}
      {notice && (
        <div className="fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-medium text-white shadow-xl">
          <Check className="h-3.5 w-3.5 hidden" />
          {notice}
        </div>
      )}
    </div>
  );
}
