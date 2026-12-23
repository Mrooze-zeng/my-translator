(function () {
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const langToggle = document.getElementById("lang-toggle");

  const sunSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const moonSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  const I18N_EN = {
    _title: "YikeTranslator — Lightweight Desktop Selection & Screenshot Translator",
    brand: "YikeTranslator",
    nav_features: "Features",
    nav_preview: "Preview",
    nav_compare: "Compare",
    nav_usage: "Quick Start",
    nav_faq: "FAQ",
    nav_download: "Download",
    hero_badge: "Latest v0.1.16 · Built natively with Tauri v2",
    hero_h1_1: "Select to translate,",
    hero_h1_2: "snap to understand.",
    hero_sub:
      "A lightweight desktop translator designed for deep reading and daily work. Instant non-focus-stealing action bar, built-in Windows offline OCR, free APIs without keys, ~5 MB installer.",
    hero_dl: "Download for Windows",
    hero_src: "View on GitHub",
    hero_m1: "✓ Open Source · No API Key Needed",
    hero_m2: "✓ Windows 10 / 11 Native Offline OCR",
    hero_m3: "✓ Signed In-App Auto Updates",
    theme_light: "Light",
    theme_dark: "Dark",
    feat_title: "Every small detail tuned for your workflow",
    feat_sub:
      "Beyond translation — crafted to stay invisible and respectful across browsers, editors, and inputs.",
    f1_t: "Non-Focus-Stealing Action Bar",
    f1_d: "Select or double-click any word to pop up a compact pill bar (Translate / Copy / Paste). Uses <code>WS_EX_NOACTIVATE</code> so you can keep typing, deleting, or pasting inside web inputs.",
    f2_t: "Zero Clipboard Pollution",
    f2_d: "Global mutex eliminates race conditions while backing up and restoring both text and screenshots. Automatically strips hidden zero-width web characters and extra blank lines.",
    f3_t: "Windows Native Offline OCR",
    f3_d: "Powered by built-in <code>Windows.Media.Ocr</code> — no giant model downloads, no API key required. Switch anytime to OpenAI-compatible vision LLMs for complex layouts.",
    f4_t: "Free Dual-Engine Translation",
    f4_d: "Includes free Google Translate out of the box with automatic MyMemory fallback. Also supports OpenAI, Qwen-VL, SiliconFlow, and local Ollama endpoints.",
    f5_t: "System Theme Across All Windows",
    f5_d: "Main window, floating toolbar, and result popup stay synced across Light, Dark, and Follow-System modes in real time.",
    f6_t: "Signed Updates & Autostart Recovery",
    f6_d: "Powered by <code>tauri-plugin-updater</code> with ed25519 signature verification. Automatically checks and restores your autostart setting after updates.",
    prev_title: "Restrained and crisp in every window",
    prev_sub:
      "Toggle the theme button in the header to compare Light and Dark modes across all views.",
    p1_t: "Floating Selection Toolbar",
    p1_d: "Tightly fitted 116×42 pill without Windows 11 DWM border artifacts. One-click Translate / Copy / Paste; hides automatically on typing or outside clicks.",
    p2_t: "Translation Result Popup",
    p2_d: "Pin on top, edit source text to re-translate, merge line breaks, read aloud, swap languages, or switch engines with a single click.",
    cmp_title: "Lightweight, without compromises",
    cmp_sub: "How YikeTranslator compares with traditional heavy desktop translators.",
    use_title: "Up and running in three steps",
    use_sub: "Works out of the box with intuitive default shortcuts.",
    s1_t: "Download & Install",
    s1_d: "Grab the latest <code>.exe</code> or <code>.msi</code> installer from Releases. Closing the main window minimizes smoothly to the system tray.",
    s2_t: "Select to Translate",
    s2_d: "Highlight any text and release to show the pill bar for Translate / Copy / Paste, or press <kbd>Alt</kbd> + <kbd>D</kbd> anytime.",
    s3_t: "Screenshot Offline OCR",
    s3_d: "Press <kbd>Alt</kbd> + <kbd>S</kbd> and drag to capture any region. Recognized offline via Windows OCR and translated instantly. Right-click or <kbd>Esc</kbd> to cancel.",
    faq_title: "Frequently Asked Questions",
    cta_title: "Make every read smoother",
    cta_sub:
      "Download YikeTranslator today and enjoy a fast, quiet desktop translation experience.",
    cta_btn: "Download Latest v0.1.16",
  };

  // 保存页面原始中文文案
  const I18N_ZH = {
    _title: document.title,
  };
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    I18N_ZH[el.getAttribute("data-i18n")] = el.innerHTML;
  });

  function applyLang(lang, persist) {
    const isEn = lang === "en";
    const dict = isEn ? I18N_EN : I18N_ZH;
    root.setAttribute("lang", isEn ? "en" : "zh-CN");
    document.title = dict._title || I18N_ZH._title;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key] !== undefined) {
        el.innerHTML = dict[key];
      }
    });
    if (langToggle) {
      langToggle.textContent = isEn ? "中" : "EN";
    }
    if (persist) {
      try {
        localStorage.setItem("yike-pages-lang", lang);
      } catch (_) {}
    }
  }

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

  // 初始化主题（优先读本地存储，否则跟随系统）
  let initialDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    const saved = localStorage.getItem("yike-pages-theme");
    if (saved === "dark") initialDark = true;
    if (saved === "light") initialDark = false;
  } catch (_) {}
  applyTheme(initialDark, false);

  // 初始化语言（URL ?lang=en 优先 -> 本地记忆 -> 默认中文）
  let initialLang = "zh";
  try {
    const paramLang = new URLSearchParams(window.location.search).get("lang");
    if (paramLang === "en" || paramLang === "zh") {
      initialLang = paramLang;
    } else {
      const savedLang = localStorage.getItem("yike-pages-lang");
      if (savedLang === "en" || savedLang === "zh") {
        initialLang = savedLang;
      }
    }
  } catch (_) {}
  if (initialLang === "en") {
    applyLang("en", false);
  }

  if (langToggle) {
    langToggle.addEventListener("click", () => {
      const next = root.getAttribute("lang") === "en" ? "zh" : "en";
      applyLang(next, true);
    });
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      applyTheme(!root.classList.contains("dark"), true);
    });
  }

  // 预览框浅色/深色切换按钮
  document.querySelectorAll(".switch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const isDark = btn.getAttribute("data-theme") === "dark";
      applyTheme(isDark, true);
    });
  });

  // FAQ 手风琴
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
})();
