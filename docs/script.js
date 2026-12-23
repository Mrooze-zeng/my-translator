(function () {
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");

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

  // 初始化主题（优先读本地存储，否则跟随系统）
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
