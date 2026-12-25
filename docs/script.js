(function () {
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const langDropdown = document.getElementById("lang-dropdown");
  const langTrigger = document.getElementById("lang-trigger");

  const sunSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const moonSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  function syncPreviewImages(isDark) {
    const mode = isDark ? "dark" : "light";
    document.querySelectorAll("[data-preview-light]").forEach((img) => {
      const target = isDark
        ? img.getAttribute("data-preview-dark")
        : img.getAttribute("data-preview-light");
      if (target && img.getAttribute("src") !== target) {
        img.setAttribute("src", target);
      }
    });
    document.querySelectorAll(".switch-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-theme") === mode);
    });
  }

  function applyTheme(dark, persist) {
    root.classList.toggle("dark", dark);
    if (themeIcon) {
      themeIcon.innerHTML = dark ? sunSvg : moonSvg;
    }
    syncPreviewImages(dark);
    if (persist) {
      try {
        localStorage.setItem("yike-pages-theme", dark ? "dark" : "light");
      } catch (_) {}
    }
  }

  let initialDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    const saved = localStorage.getItem("yike-pages-theme");
    if (saved === "dark") initialDark = true;
    if (saved === "light") initialDark = false;
  } catch (_) {}
  applyTheme(initialDark, false);

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      applyTheme(!root.classList.contains("dark"), true);
    });
  }

  document.querySelectorAll(".switch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTheme(btn.getAttribute("data-theme") === "dark", true);
    });
  });

  if (langDropdown && langTrigger) {
    const closeMenu = () => {
      langDropdown.classList.remove("open");
      langTrigger.setAttribute("aria-expanded", "false");
    };

    langTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !langDropdown.classList.contains("open");
      langDropdown.classList.toggle("open", willOpen);
      langTrigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    document.addEventListener("click", (e) => {
      if (!langDropdown.contains(e.target)) closeMenu();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  document.querySelectorAll(".faq-item").forEach((item) => {
    const btn = item.querySelector(".faq-q");
    const panel = item.querySelector(".faq-a");
    if (!btn || !panel) return;
    btn.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item.open").forEach((other) => {
        other.classList.remove("open");
        const otherPanel = other.querySelector(".faq-a");
        if (otherPanel) otherPanel.style.maxHeight = null;
      });
      if (!isOpen) {
        item.classList.add("open");
        panel.style.maxHeight = panel.scrollHeight + "px";
      }
    });
  });
  // 动态同步 GitHub Latest Release 版本号、精确系统包直链与 macOS 芯片选择弹窗
  const VERSION_CACHE_KEY = "lt-latest-release-v5";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHttpsUrl(url, fallback) {
    if (typeof url === "string" && /^https:\/\/[^\s"'<>]+$/i.test(url.trim())) {
      return url.trim();
    }
    return fallback;
  }
  const RELEASES_BASE = "https://github.com/Mrooze-zeng/yikra/releases";
  const VERSION_RE = /v\d+\.\d+\.\d+/g;

  const DL_I18N = {
    zh: {
      title: "下载轻译",
      sub: "请选择对应系统与芯片架构的安装包",
      macGroup: "macOS（请选择芯片类型）",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "M1 / M2 / M3 / M4 系列 Mac",
      intelName: "Intel 芯片",
      intelDesc: "x86_64 架构 Mac",
      universalBadge: "通用包",
      winExeName: "Windows 安装包（.exe）",
      winExeDesc: "推荐 · 支持后台静默自动更新",
      winMsiName: "Windows 安装包（.msi）",
      winMsiDesc: "适合标准 MSI 部署",
      pending: "当前版本构建中，查看 Releases",
      download: "下载",
      allReleases: "查看此版本全部文件 →",
      loading: "正在获取最新版本...",
      recommended: "推荐",
    },
    en: {
      title: "Download Light Translator",
      sub: "Choose the installer for your OS and chip architecture",
      macGroup: "macOS (Choose your chip)",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "M1 / M2 / M3 / M4 Macs",
      intelName: "Intel",
      intelDesc: "x86_64 Macs",
      universalBadge: "Universal",
      winExeName: "Windows Installer (.exe)",
      winExeDesc: "Recommended · Silent auto-updates",
      winMsiName: "Windows Installer (.msi)",
      winMsiDesc: "Standard MSI package",
      pending: "Building for this release · View Releases",
      download: "Download",
      allReleases: "View all release files →",
      loading: "Fetching latest release...",
      recommended: "Recommended",
    },
    ja: {
      title: "Light Translator をダウンロード",
      sub: "OS とチップアーキテクチャを選択してください",
      macGroup: "macOS（チップを選択）",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "M1 / M2 / M3 / M4 搭載 Mac",
      intelName: "Intel チップ",
      intelDesc: "x86_64 搭載 Mac",
      universalBadge: "ユニバーサル",
      winExeName: "Windows インストーラー (.exe)",
      winExeDesc: "推奨 · サイレント自動更新に対応",
      winMsiName: "Windows インストーラー (.msi)",
      winMsiDesc: "標準 MSI パッケージ",
      pending: "このバージョンでは準備中 · Releases を確認",
      download: "ダウンロード",
      allReleases: "すべてのファイルを見る →",
      loading: "最新バージョンを取得中...",
      recommended: "推奨",
    },
    ko: {
      title: "Light Translator 다운로드",
      sub: "운영체제와 칩 아키텍처를 선택하세요",
      macGroup: "macOS (칩 유형 선택)",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "M1 / M2 / M3 / M4 Mac",
      intelName: "Intel 칩",
      intelDesc: "x86_64 Mac",
      universalBadge: "유니버설",
      winExeName: "Windows 설치 파일 (.exe)",
      winExeDesc: "권장 · 백그라운드 자동 업데이트 지원",
      winMsiName: "Windows 설치 파일 (.msi)",
      winMsiDesc: "표준 MSI 패키지",
      pending: "현재 버전 빌드 중 · Releases 보기",
      download: "다운로드",
      allReleases: "전체 파일 보기 →",
      loading: "최신 버전을 확인하는 중...",
      recommended: "권장",
    },
    es: {
      title: "Descargar Light Translator",
      sub: "Elige el instalador según tu sistema y arquitectura",
      macGroup: "macOS (Elige tu chip)",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "Mac con M1 / M2 / M3 / M4",
      intelName: "Intel",
      intelDesc: "Mac con x86_64",
      universalBadge: "Universal",
      winExeName: "Instalador de Windows (.exe)",
      winExeDesc: "Recomendado · Actualizaciones silenciosas",
      winMsiName: "Instalador de Windows (.msi)",
      winMsiDesc: "Paquete MSI estándar",
      pending: "En compilación · Ver Releases",
      download: "Descargar",
      allReleases: "Ver todos los archivos →",
      loading: "Obteniendo la última versión...",
      recommended: "Recomendado",
    },
    fr: {
      title: "Télécharger Light Translator",
      sub: "Choisissez l'installeur selon votre système et votre puce",
      macGroup: "macOS (Choisissez votre puce)",
      winGroup: "Windows",
      armName: "Apple Silicon",
      armDesc: "Mac M1 / M2 / M3 / M4",
      intelName: "Intel",
      intelDesc: "Mac x86_64",
      universalBadge: "Universel",
      winExeName: "Installeur Windows (.exe)",
      winExeDesc: "Recommandé · Mises à jour silencieuses",
      winMsiName: "Installeur Windows (.msi)",
      winMsiDesc: "Paquet MSI standard",
      pending: "Compilation en cours · Voir Releases",
      download: "Télécharger",
      allReleases: "Voir tous les fichiers →",
      loading: "Récupération de la dernière version...",
      recommended: "Recommandé",
    },
  };

  function getDlText() {
    const lang = (document.documentElement.getAttribute("lang") || "zh").toLowerCase().slice(0, 2);
    return DL_I18N[lang] || DL_I18N.zh;
  }

  let latestReleaseInfo = null;
  let dlModalEl = null;

  function pickAssets(assets) {
    if (!Array.isArray(assets)) return {};
    const valid = assets.filter(
      (a) =>
        a &&
        typeof a.name === "string" &&
        typeof a.browser_download_url === "string" &&
        !a.name.toLowerCase().endsWith(".sig") &&
        !a.name.toLowerCase().endsWith(".json")
    );
    const lower = (a) => a.name.toLowerCase();
    const winExe =
      valid.find((a) => lower(a).endsWith("-setup.exe")) ||
      valid.find((a) => lower(a).endsWith(".exe"));
    const winMsi = valid.find((a) => lower(a).endsWith(".msi"));
    const dmgs = valid.filter((a) => lower(a).endsWith(".dmg"));
    const macUniversal = dmgs.find((a) => lower(a).includes("universal"));
    const macArm = dmgs.find((a) => lower(a).includes("aarch64") || lower(a).includes("arm64"));
    const macIntel = dmgs.find(
      (a) =>
        lower(a).includes("x86_64") ||
        lower(a).includes("x64") ||
        lower(a).includes("amd64") ||
        lower(a).includes("intel")
    );
    const macFallback = !macUniversal && !macArm && !macIntel ? dmgs[0] : null;
    const toItem = (a) => {
      if (!a || typeof a.browser_download_url !== "string") return null;
      const url = safeHttpsUrl(a.browser_download_url, "");
      return url ? { name: a.name, url } : null;
    };
    return {
      winExe: toItem(winExe),
      winMsi: toItem(winMsi),
      macUniversal: toItem(macUniversal),
      macArm: toItem(macArm),
      macIntel: toItem(macIntel),
      macFallback: toItem(macFallback),
    };
  }

  function releasePageUrl(info) {
    return info && info.tag ? `${RELEASES_BASE}/tag/${info.tag}` : `${RELEASES_BASE}/latest`;
  }

  function buildDlItem(name, desc, href, opts) {
    const t = getDlText();
    const isDisabled = !opts || !opts.ready;
    const badge = opts && opts.badge ? `<span class="dl-tag">${escapeHtml(opts.badge)}</span>` : "";
    const cls = ["dl-item"];
    if (opts && opts.primary && !isDisabled) cls.push("dl-item-primary");
    if (isDisabled) cls.push("dl-item-disabled");
    const safeHref = escapeHtml(safeHttpsUrl(href, `${RELEASES_BASE}/latest`));
    return `<a class="${cls.join(" ")}" href="${safeHref}"${isDisabled ? ' target="_blank" rel="noopener"' : ""}>
      <span class="dl-item-left">
        <span class="dl-item-name">${escapeHtml(name)}${badge}</span>
        <span class="dl-item-desc">${escapeHtml(desc)}</span>
      </span>
      <span class="dl-item-action">${escapeHtml(isDisabled ? "Releases" : t.download)}</span>
    </a>`;
  }

  function renderDlModal() {
    if (!dlModalEl) return;
    const t = getDlText();
    const info = latestReleaseInfo;
    const assets = (info && info.assets) || {};
    const fallbackPage = releasePageUrl(info);
    const isMac = /macintosh|mac os x/i.test(navigator.userAgent || "");

    const armAsset = assets.macArm || assets.macUniversal || assets.macFallback;
    const intelAsset = assets.macIntel || assets.macUniversal || assets.macFallback;
    const armIsUniversal = !assets.macArm && !!assets.macUniversal;
    const intelIsUniversal = !assets.macIntel && !!assets.macUniversal;

    const macItems = [
      buildDlItem(
        t.armName,
        armAsset ? armAsset.name : info ? t.pending : t.loading,
        armAsset ? armAsset.url : fallbackPage,
        { ready: !!armAsset, primary: isMac, badge: armIsUniversal ? t.universalBadge : "" }
      ),
      buildDlItem(
        t.intelName,
        intelAsset ? intelAsset.name : info ? t.pending : t.loading,
        intelAsset ? intelAsset.url : fallbackPage,
        { ready: !!intelAsset, badge: intelIsUniversal ? t.universalBadge : "" }
      ),
    ].join("");

    const winItems = [
      buildDlItem(
        t.winExeName,
        assets.winExe ? assets.winExe.name : info ? t.pending : t.loading,
        assets.winExe ? assets.winExe.url : fallbackPage,
        { ready: !!assets.winExe, primary: !isMac && !!assets.winExe, badge: !isMac && assets.winExe ? t.recommended : "" }
      ),
      buildDlItem(
        t.winMsiName,
        assets.winMsi ? assets.winMsi.name : info ? t.pending : t.loading,
        assets.winMsi ? assets.winMsi.url : fallbackPage,
        { ready: !!assets.winMsi, primary: !isMac && !assets.winExe && !!assets.winMsi }
      ),
    ].join("");

    const groupsHtml = isMac
      ? `<div class="dl-group-label">${t.macGroup}</div><div class="dl-list">${macItems}</div>
         <div class="dl-group-label">${t.winGroup}</div><div class="dl-list">${winItems}</div>`
      : `<div class="dl-group-label">${t.winGroup}</div><div class="dl-list">${winItems}</div>
         <div class="dl-group-label">${t.macGroup}</div><div class="dl-list">${macItems}</div>`;

    const versionLabel = info && info.tag ? info.tag : "";
    const safeVersion = escapeHtml(versionLabel);
    const safeFallback = escapeHtml(safeHttpsUrl(fallbackPage, `${RELEASES_BASE}/latest`));
    dlModalEl.innerHTML = `<div class="dl-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(t.title)}">
      <div class="dl-modal-head">
        <div>
          <h3 class="dl-modal-title">${escapeHtml(t.title)}${safeVersion ? ` <span class="dl-tag">${safeVersion}</span>` : ""}</h3>
          <p class="dl-modal-sub">${escapeHtml(t.sub)}</p>
        </div>
        <button type="button" class="dl-close" aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      ${groupsHtml}
      <div class="dl-modal-foot">
        <span>${safeVersion ? `Release ${safeVersion}` : "GitHub Releases"}</span>
        <a href="${safeFallback}" target="_blank" rel="noopener">${escapeHtml(t.allReleases)}</a>
      </div>
    </div>`;

    const closeBtn = dlModalEl.querySelector(".dl-close");
    if (closeBtn) closeBtn.addEventListener("click", closeDlModal);
  }

  function closeDlModal() {
    if (dlModalEl) dlModalEl.classList.remove("open");
  }

  function openDlModal() {
    if (!dlModalEl) {
      dlModalEl = document.createElement("div");
      dlModalEl.className = "dl-modal-overlay";
      dlModalEl.addEventListener("click", (e) => {
        if (e.target === dlModalEl) closeDlModal();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeDlModal();
      });
      document.body.appendChild(dlModalEl);
    }
    renderDlModal();
    requestAnimationFrame(() => {
      if (dlModalEl) dlModalEl.classList.add("open");
    });
  }

  function bindDownloadButtons() {
    document.querySelectorAll('a[href*="/releases/latest"], a[data-download-modal="true"]').forEach((a) => {
      if (a.dataset.dlBound === "1") return;
      a.dataset.dlBound = "1";
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openDlModal();
      });
    });
  }

  function applyReleaseInfo(info) {
    if (!info || !info.tag || !/^v\d+\.\d+\.\d+$/.test(info.tag)) return;
    latestReleaseInfo = info;

    document.querySelectorAll(".badge span:last-child, .cta-banner .btn-light, .js-version").forEach((el) => {
      if (el.textContent && VERSION_RE.test(el.textContent)) {
        el.textContent = el.textContent.replace(VERSION_RE, info.tag);
      }
      VERSION_RE.lastIndex = 0;
    });
    const ldScript = document.querySelector('script[type="application/ld+json"]');
    if (ldScript && ldScript.textContent) {
      ldScript.textContent = ldScript.textContent.replace(
        /"softwareVersion"\s*:\s*"[^"]+"/,
        `"softwareVersion": "${info.tag.replace(/^v/, "")}"`
      );
    }

    const assets = info.assets || {};
    const fallbackPage = releasePageUrl(info);
    // 显式指定平台/架构的直链按钮（绝不跨平台错误兜底）
    if (assets.winExe) {
      document.querySelectorAll('[data-download="win-exe"]').forEach((a) => a.setAttribute("href", assets.winExe.url));
    }
    if (assets.winMsi) {
      document.querySelectorAll('[data-download="win-msi"]').forEach((a) => a.setAttribute("href", assets.winMsi.url));
    }
    const armTarget = assets.macArm || assets.macUniversal || assets.macFallback;
    if (armTarget) {
      document.querySelectorAll('[data-download="mac-arm"]').forEach((a) => a.setAttribute("href", armTarget.url));
    }
    const intelTarget = assets.macIntel || assets.macUniversal || assets.macFallback;
    if (intelTarget) {
      document.querySelectorAll('[data-download="mac-intel"]').forEach((a) => a.setAttribute("href", intelTarget.url));
    }
    if (assets.macUniversal || assets.macFallback) {
      const macUrl = (assets.macUniversal || assets.macFallback).url;
      document.querySelectorAll('[data-download="mac-dmg"]').forEach((a) => a.setAttribute("href", macUrl));
    }

    // 同步当前已打开弹窗
    if (dlModalEl && dlModalEl.classList.contains("open")) {
      renderDlModal();
    }

    // 通用下载按钮默认指向当前版本 Release 页面作为无 JS/中键新标签兜底，左键弹出精确系统/芯片选择器
    document.querySelectorAll('a[href$="/releases/latest"]').forEach((a) => {
      if (a.hasAttribute("data-download")) return;
      a.setAttribute("href", fallbackPage);
      a.setAttribute("data-download-modal", "true");
    });
    bindDownloadButtons();
  }

  bindDownloadButtons();

  // 点击「观看 30 秒介绍」时按需加载并弹出纯净视频播放模态框
  const watchDemoBtn = document.getElementById("btn-watch-demo");
  if (watchDemoBtn) {
    let demoOverlay = null;
    const closeDemo = () => {
      if (!demoOverlay) return;
      demoOverlay.classList.remove("open");
      const wrap = demoOverlay.querySelector(".demo-modal");
      const frame = wrap ? wrap.querySelector("iframe") : null;
      if (frame) frame.remove();
    };
    const openDemo = () => {
      if (!demoOverlay) {
        demoOverlay = document.createElement("div");
        demoOverlay.className = "demo-modal-overlay";
        demoOverlay.innerHTML = `<div class="demo-modal" role="dialog" aria-modal="true" aria-label="30s Demo">
          <button type="button" class="demo-close" aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>`;
        demoOverlay.addEventListener("click", (e) => {
          if (e.target === demoOverlay) closeDemo();
        });
        const closeBtn = demoOverlay.querySelector(".demo-close");
        if (closeBtn) closeBtn.addEventListener("click", closeDemo);
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape") closeDemo();
        });
        document.body.appendChild(demoOverlay);
      }
      const wrap = demoOverlay.querySelector(".demo-modal");
      if (wrap && !wrap.querySelector("iframe")) {
        const frame = document.createElement("iframe");
        frame.src = "promo.html?embed=1&v=2";
        frame.title = "轻译（Light Translator）30 秒产品介绍视频";
        frame.allow = "autoplay";
        frame.allowFullscreen = true;
        wrap.appendChild(frame);
      }
      requestAnimationFrame(() => demoOverlay && demoOverlay.classList.add("open"));
    };
    watchDemoBtn.addEventListener("click", openDemo);
  }

  try {
    const cachedRaw = sessionStorage.getItem(VERSION_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && cached.tag && Date.now() - cached.ts < 60 * 1000) {
        applyReleaseInfo(cached);
      } else {
        throw new Error("expired");
      }
    } else {
      throw new Error("miss");
    }
  } catch (_) {
    fetch("https://api.github.com/repos/Mrooze-zeng/yikra/releases/latest", {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.tag_name) {
          const info = {
            tag: data.tag_name,
            assets: pickAssets(data.assets),
            ts: Date.now(),
          };
          applyReleaseInfo(info);
          try {
            sessionStorage.setItem(VERSION_CACHE_KEY, JSON.stringify(info));
          } catch (_) {}
        }
      })
      .catch(() => {});
  }
})();
