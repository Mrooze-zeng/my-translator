import { useCallback, useEffect, useRef, useState } from "react";
import { check, Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { DISMISSED_UPDATE_KEY } from "../constants/links";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "latest"
  | "downloading"
  | "error";

// 初次启动延迟：8s ~ 25s；后续不定时轮询间隔：4h ~ 8h
const INITIAL_DELAY_MIN_MS = 8_000;
const INITIAL_DELAY_SPAN_MS = 17_000;
const POLL_MIN_MS = 4 * 60 * 60 * 1_000;
const POLL_SPAN_MS = 4 * 60 * 60 * 1_000;

function readDismissedVersion(): string | null {
  try {
    return localStorage.getItem(DISMISSED_UPDATE_KEY);
  } catch {
    return null;
  }
}

function saveDismissedVersion(version: string) {
  try {
    localStorage.setItem(DISMISSED_UPDATE_KEY, version);
  } catch {
    // noop
  }
}

export function useUpdater(autoCheckEnabled: boolean) {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const checkForUpdate = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) {
      setUpdateStatus("checking");
      setUpdateMessage(null);
    }
    try {
      const update = await check();
      if (update) {
        setAvailableUpdate(update);
        setUpdateStatus("available");
        setUpdateMessage(
          update.body ? update.body.slice(0, 240) : `发现新版本 v${update.version}`
        );

        const dismissedVersion = readDismissedVersion();
        // 手动检查始终弹窗；后台静默检查仅在用户未关闭过该版本时弹窗
        if (!silent || dismissedVersion !== update.version) {
          setShowUpdateModal(true);
        }
      } else {
        setAvailableUpdate(null);
        setShowUpdateModal(false);
        if (!silent) {
          setUpdateStatus("latest");
          setUpdateMessage("当前已是最新版本");
        }
      }
    } catch (err) {
      if (!silent) {
        setUpdateStatus("error");
        const msg = String(err);
        if (msg.includes("Could not fetch a valid release JSON")) {
          setUpdateMessage("暂无可用的更新清单（新版本可能正在构建中），请稍后重试。");
        } else {
          setUpdateMessage(`检查更新失败: ${msg}`);
        }
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const dismissUpdateModal = useCallback(() => {
    if (availableUpdate?.version) {
      saveDismissedVersion(availableUpdate.version);
    }
    setShowUpdateModal(false);
  }, [availableUpdate]);

  const installUpdate = useCallback(async () => {
    if (!availableUpdate) return;
    setUpdateStatus("downloading");
    setDownloadProgress(0);
    setUpdateMessage("正在下载更新包…");
    try {
      let downloaded = 0;
      let total = 0;
      await availableUpdate.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? 0;
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          if (total > 0) {
            setDownloadProgress(Math.min(100, Math.round((downloaded / total) * 100)));
          }
        } else if (event.event === "Finished") {
          setDownloadProgress(100);
          setUpdateMessage("下载完成，正在重启应用…");
        }
      });
      await relaunch();
    } catch (err) {
      setUpdateStatus("error");
      setUpdateMessage(`安装更新失败: ${String(err)}`);
    }
  }, [availableUpdate]);

  // 不定时后台检测更新（启动随机延迟 + 每 4~8 小时随机间隔）
  useEffect(() => {
    clearTimer();
    if (!autoCheckEnabled) return;

    let cancelled = false;
    const scheduleNext = (delayMs: number) => {
      timerRef.current = window.setTimeout(async () => {
        if (cancelled) return;
        await checkForUpdate(true);
        if (!cancelled) {
          const nextDelay = POLL_MIN_MS + Math.floor(Math.random() * POLL_SPAN_MS);
          scheduleNext(nextDelay);
        }
      }, delayMs);
    };

    const initialDelay =
      INITIAL_DELAY_MIN_MS + Math.floor(Math.random() * INITIAL_DELAY_SPAN_MS);
    scheduleNext(initialDelay);

    return () => {
      cancelled = true;
      clearTimer();
    };
  }, [autoCheckEnabled, checkForUpdate, clearTimer]);

  return {
    updateStatus,
    availableUpdate,
    updateMessage,
    downloadProgress,
    showUpdateModal,
    setShowUpdateModal,
    checkForUpdate,
    dismissUpdateModal,
    installUpdate,
  };
}
