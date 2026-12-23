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
  // 动态同步 GitHub Latest Release 版本号（缓存 10 分钟，避免频繁请求限流）
  const VERSION_CACHE_KEY = "yikra-latest-version";
  const VERSION_RE = /v\d+\.\d+\.\d+/g;

  function applyVersion(tag) {
    if (!tag || !/^v\d+\.\d+\.\d+$/.test(tag)) return;
    document.querySelectorAll(".badge span:last-child, .cta-banner .btn-light, .js-version").forEach((el) => {
      if (el.textContent && VERSION_RE.test(el.textContent)) {
        el.textContent = el.textContent.replace(VERSION_RE, tag);
      }
      VERSION_RE.lastIndex = 0;
    });
    const ldScript = document.querySelector('script[type="application/ld+json"]');
    if (ldScript && ldScript.textContent) {
      ldScript.textContent = ldScript.textContent.replace(
        /"softwareVersion"\s*:\s*"[^"]+"/,
        `"softwareVersion": "${tag.replace(/^v/, "")}"`
      );
    }
  }

  try {
    const cachedRaw = sessionStorage.getItem(VERSION_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && cached.tag && Date.now() - cached.ts < 10 * 60 * 1000) {
        applyVersion(cached.tag);
      } else {
        throw new Error("expired");
      }
    } else {
      throw new Error("miss");
    }
  } catch (_) {
    fetch("https://api.github.com/repos/Mrooze-zeng/yikra/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.tag_name) {
          applyVersion(data.tag_name);
          try {
            sessionStorage.setItem(
              VERSION_CACHE_KEY,
              JSON.stringify({ tag: data.tag_name, ts: Date.now() })
            );
          } catch (_) {}
        }
      })
      .catch(() => {});
  }
})();
