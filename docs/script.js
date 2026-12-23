(function () {
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const langDropdown = document.getElementById("lang-dropdown");
  const langTrigger = document.getElementById("lang-trigger");
  const langCurrent = document.getElementById("lang-current");
  const LANG_LABELS = {
    "zh-CN": "简体中文",
    en: "English",
    ja: "日本語",
    ko: "한국어",
    es: "Español",
    fr: "Français",
  };

  const sunSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const moonSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

  const I18N = {
    en: {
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
      prev_sub: "Toggle the theme button to compare Light and Dark modes across all views.",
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
      s2_d: "Highlight any text and release to show the pill bar, or press <kbd>Alt</kbd> + <kbd>D</kbd> anytime.",
      s3_t: "Screenshot Offline OCR",
      s3_d: "Press <kbd>Alt</kbd> + <kbd>S</kbd> and drag to capture any region. Recognized offline via Windows OCR and translated instantly.",
      faq_title: "Frequently Asked Questions",
      cta_title: "Make every read smoother",
      cta_sub: "Download YikeTranslator today and enjoy a fast, quiet desktop translation experience.",
      cta_btn: "Download Latest v0.1.16",
    },
    ja: {
      _title: "YikeTranslator — 軽量デスクトップ選択・スクリーンショット翻訳",
      brand: "YikeTranslator",
      nav_features: "特長",
      nav_preview: "プレビュー",
      nav_compare: "比較",
      nav_usage: "使い方",
      nav_faq: "FAQ",
      nav_download: "ダウンロード",
      hero_badge: "最新 v0.1.16 · Tauri v2 ネイティブ構築",
      hero_h1_1: "選んで即翻訳、",
      hero_h1_2: "撮ってすぐ理解。",
      hero_sub:
        "読書や業務に最適な軽量デスクトップ翻訳アプリ。フォーカスを奪わないフローティングバー、Windows オフライン OCR、API キー不要の無料翻訳を搭載（約 5 MB）。",
      hero_dl: "Windows 版をダウンロード",
      hero_src: "GitHub で見る",
      hero_m1: "✓ オープンソース · API キー不要",
      hero_m2: "✓ Windows 10 / 11 オフライン OCR",
      hero_m3: "✓ 署名検証付き自動アップデート",
      theme_light: "ライト",
      theme_dark: "ダーク",
      feat_title: "ワークフローを妨げない細部へのこだわり",
      feat_sub: "ブラウザ、エディタ、入力欄のどこでも快適に使えるよう設計しました。",
      f1_t: "フォーカスを奪わないバー",
      f1_d: "テキスト選択やダブルクリックでコンパクトバー（翻訳 / コピー / 貼付）を表示。<code>WS_EX_NOACTIVATE</code> により入力欄での入力・削除・貼付を邪魔しません。",
      f2_t: "クリップボードを汚さない",
      f2_d: "排他ロックで競合を防ぎ、テキストもスクリーンショット画像も安全にバックアップ・復元。ゼロ幅文字などの不可視文字も自動除去します。",
      f3_t: "Windows オフライン OCR",
      f3_d: "標準搭載の <code>Windows.Media.Ocr</code> を使用。大容量モデルや API キー不要で即座に認識できます。視覚 LLM API への切替も可能です。",
      f4_t: "無料デュアル翻訳エンジン",
      f4_d: "Google 無料翻訳に加え、失敗時は MyMemory に自動フォールバック。OpenAI やローカル Ollama 互換 API にも対応しています。",
      f5_t: "全ウィンドウでテーマ同期",
      f5_d: "メイン画面・フローティングバー・結果ポップアップがライト / ダーク / システム連動でリアルタイムに同期します。",
      f6_t: "オンライン更新と自動起動復元",
      f6_d: "<code>tauri-plugin-updater</code> の ed25519 署名検証で安全に更新。更新後も自動起動設定を自動でチェック・復元します。",
      prev_title: "すべてのウィンドウを端正で洗練されたデザインに",
      prev_sub: "テーマ切替ボタンでライト / ダーク表示を比較できます。",
      p1_t: "フローティング選択バー",
      p1_d: "116×42 のコンパクトなカプセル型。余計な枠線なし。入力や外部クリックで自動的に閉じます。",
      p2_t: "翻訳結果ポップアップ",
      p2_d: "ピン留め、原文編集からの再翻訳、改行結合、音声読み上げ、言語入れ替え、エンジン切替に対応。",
      cmp_title: "軽量でも、体験は妥協しない",
      cmp_sub: "従来の重いデスクトップ翻訳ツールとの比較。",
      use_title: "3 ステップですぐ使える",
      use_sub: "直感的なデフォルトショートカットで即戦力。",
      s1_t: "ダウンロード & インストール",
      s1_d: "Releases から最新の <code>.exe</code> / <code>.msi</code> を入手。閉じるとシステムトレイに常駐します。",
      s2_t: "選択して翻訳",
      s2_d: "テキストを選択して離すだけでバーが表示されます。<kbd>Alt</kbd> + <kbd>D</kbd> でも起動できます。",
      s3_t: "スクショ オフライン翻訳",
      s3_d: "<kbd>Alt</kbd> + <kbd>S</kbd> で範囲をドラッグすると、Windows OCR で即座に認識・翻訳します。",
      faq_title: "よくある質問",
      cta_title: "毎日のリーディングをもっとスムーズに",
      cta_sub: "YikeTranslator を今すぐダウンロードして、軽快な翻訳体験を。",
      cta_btn: "最新版 v0.1.16 をダウンロード",
    },
    ko: {
      _title: "YikeTranslator — 가벼운 데스크톱 선택·스크린샷 번역기",
      brand: "YikeTranslator",
      nav_features: "주요 기능",
      nav_preview: "미리보기",
      nav_compare: "비교",
      nav_usage: "사용 방법",
      nav_faq: "FAQ",
      nav_download: "다운로드",
      hero_badge: "최신 v0.1.16 · Tauri v2 네이티브 빌드",
      hero_h1_1: "선택하면 바로 번역,",
      hero_h1_2: "캡처하면 즉시 이해.",
      hero_sub:
        "읽기와 업무 흐름을 방해하지 않는 초경량 데스크톱 번역기. 포커스를 뺏지 않는 플로팅 바, Windows 오프라인 OCR, API 키 없는 무료 번역을 제공합니다(약 5MB).",
      hero_dl: "Windows용 다운로드",
      hero_src: "GitHub 소스 보기",
      hero_m1: "✓ 오픈소스 · API 키 불필요",
      hero_m2: "✓ Windows 10 / 11 오프라인 OCR",
      hero_m3: "✓ 서명 검증 자동 업데이트",
      theme_light: "라이트",
      theme_dark: "다크",
      feat_title: "작업 흐름을 위한 세심한 디테일",
      feat_sub: "브라우저, 에디터, 입력창 어디서나 자연스럽게 동작합니다.",
      f1_t: "포커스를 뺏지 않는 액션 바",
      f1_d: "텍스트를 드래그하거나 더블 클릭하면 간결한 캡슐 바(번역/복사/붙여넣기)가 표시됩니다. <code>WS_EX_NOACTIVATE</code>로 입력창에서 타이핑·삭제·붙여넣기를 그대로 할 수 있습니다.",
      f2_t: "클립보드 완벽 보호",
      f2_d: "전역 뮤텍스로 충돌을 방지하며 텍스트와 스크린샷 이미지를 안전하게 복원합니다. 웹의 보이지 않는 특수 문자도 자동 제거합니다.",
      f3_t: "Windows 기본 오프라인 OCR",
      f3_d: "내장 <code>Windows.Media.Ocr</code>로 대용량 모델이나 API 키 없이 오프라인 인식합니다. 복잡한 문서는 비전 LLM API로 전환할 수 있습니다.",
      f4_t: "무료 이중 번역 엔진",
      f4_d: "무료 Google 번역을 기본 내장하며 오류 시 MyMemory로 자동 전환됩니다. OpenAI 및 로컬 Ollama 호환 API도 지원합니다.",
      f5_t: "전 창 실시간 테마 동기화",
      f5_d: "메인 창, 플로팅 바, 결과 팝업이 라이트/다크/시스템 설정을 실시간으로 동기화합니다.",
      f6_t: "온라인 업데이트 및 자동 실행 복구",
      f6_d: "<code>tauri-plugin-updater</code> ed25519 서명 검증으로 안전하게 업데이트하며, 업데이트 후에도 자동 실행 설정을 자동 복구합니다.",
      prev_title: "모든 창에 담긴 간결하고 선명한 디자인",
      prev_sub: "테마 버튼으로 라이트/다크 모드를 실시간 비교해 보세요.",
      p1_t: "플로팅 선택 바",
      p1_d: "116×42 초소형 캡슐로 Windows 11 불필요한 테두리를 제거했습니다. 키 입력이나 외부 클릭 시 자동 숨김.",
      p2_t: "번역 결과 팝업",
      p2_d: "상단 고정, 원문 편집 재번역, 줄바꿈 병합, 음성 읽기, 언어 전환 및 엔진 재시도를 지원합니다.",
      cmp_title: "가볍지만 타협 없는 완성도",
      cmp_sub: "기존 무거운 데스크톱 번역기와의 핵심 비교.",
      use_title: "세 단계로 간편하게 시작",
      use_sub: "설치 직후 직관적인 단축키로 바로 사용하세요.",
      s1_t: "다운로드 및 설치",
      s1_d: "Releases에서 최신 <code>.exe</code> / <code>.msi</code> 설치 파일을 다운로드하세요. 창을 닫으면 트레이에 상주합니다.",
      s2_t: "선택하여 번역",
      s2_d: "텍스트를 선택하고 마우스를 떼면 바가 나타납니다. <kbd>Alt</kbd> + <kbd>D</kbd>로도 실행할 수 있습니다.",
      s3_t: "스크린샷 오프라인 번역",
      s3_d: "<kbd>Alt</kbd> + <kbd>S</kbd>로 영역을 드래그하면 Windows OCR로 즉시 인식하고 번역합니다.",
      faq_title: "자주 묻는 질문",
      cta_title: "더 매끄러운 읽기 경험을 시작하세요",
      cta_sub: "지금 YikeTranslator를 다운로드해 빠르고 조용한 번역을 경험해 보세요.",
      cta_btn: "최신 v0.1.16 다운로드",
    },
    es: {
      _title: "YikeTranslator — Traductor ligero de selección y captura para Windows",
      brand: "YikeTranslator",
      nav_features: "Funciones",
      nav_preview: "Vista previa",
      nav_compare: "Comparar",
      nav_usage: "Inicio rápido",
      nav_faq: "FAQ",
      nav_download: "Descargar",
      hero_badge: "Última v0.1.16 · Construido nativamente con Tauri v2",
      hero_h1_1: "Selecciona para traducir,",
      hero_h1_2: "captura para entender.",
      hero_sub:
        "Traductor de escritorio ligero (~5 MB) con barra flotante que no roba el foco, OCR sin conexión nativo de Windows y motores gratuitos sin clave API.",
      hero_dl: "Descargar para Windows",
      hero_src: "Ver en GitHub",
      hero_m1: "✓ Código abierto · Sin clave API",
      hero_m2: "✓ OCR sin conexión Windows 10 / 11",
      hero_m3: "✓ Actualizaciones firmadas en la app",
      theme_light: "Claro",
      theme_dark: "Oscuro",
      feat_title: "Cada detalle pensado para tu flujo de trabajo",
      feat_sub: "Diseñado para integrarse sin molestias en navegadores, editores y formularios.",
      f1_t: "Barra flotante sin robar foco",
      f1_d: "Resalta o haz doble clic para mostrar la barra compacta (Traducir / Copiar / Pegar). Usa <code>WS_EX_NOACTIVATE</code> para que sigas escribiendo o pegando sin interrupciones.",
      f2_t: "Protección total del portapapeles",
      f2_d: "Bloqueo global y copia de seguridad completa de texto e imágenes. Limpia automáticamente caracteres invisibles copiados de la web.",
      f3_t: "OCR sin conexión nativo de Windows",
      f3_d: "Utiliza <code>Windows.Media.Ocr</code> sin descargar modelos pesados ni claves API. Opcionalmente cambia a modelos de visión compatibles con OpenAI.",
      f4_t: "Doble motor gratuito",
      f4_d: "Google Translate gratuito con respaldo automático en MyMemory. También admite OpenAI, Qwen-VL y Ollama local.",
      f5_t: "Tema sincronizado en todas las ventanas",
      f5_d: "Ventana principal, barra flotante y tarjeta de resultados sincronizadas en modos Claro, Oscuro y Sistema.",
      f6_t: "Actualizaciones firmadas y autoarranque",
      f6_d: "Actualizaciones seguras con firma ed25519 (<code>tauri-plugin-updater</code>). Restaura automáticamente el inicio con Windows tras actualizar.",
      prev_title: "Diseño limpio y preciso en cada ventana",
      prev_sub: "Cambia el tema para comparar los modos claro y oscuro en tiempo real.",
      p1_t: "Barra de selección flotante",
      p1_d: "Cápsula compacta de 116×42 sin bordes grises de Windows 11. Se oculta automáticamente al escribir o hacer clic fuera.",
      p2_t: "Ventana de traducción",
      p2_d: "Fijar arriba, editar texto para retraducir, unir saltos de línea, lectura en voz alta y cambio de motor.",
      cmp_title: "Ligero, sin renunciar a nada",
      cmp_sub: "Comparación frente a traductores tradicionales pesados.",
      use_title: "Listo en tres pasos",
      use_sub: "Funciona al instante con atajos intuitivos.",
      s1_t: "Descarga e instala",
      s1_d: "Obtén el instalador <code>.exe</code> o <code>.msi</code> desde Releases. Al cerrar se minimiza a la bandeja del sistema.",
      s2_t: "Selecciona para traducir",
      s2_d: "Resalta texto y suelta para ver la barra, o pulsa <kbd>Alt</kbd> + <kbd>D</kbd>.",
      s3_t: "Captura con OCR offline",
      s3_d: "Pulsa <kbd>Alt</kbd> + <kbd>S</kbd> y arrastra para reconocer y traducir al instante sin conexión.",
      faq_title: "Preguntas frecuentes",
      cta_title: "Haz cada lectura más fluida",
      cta_sub: "Descarga YikeTranslator y disfruta de una traducción rápida y discreta.",
      cta_btn: "Descargar v0.1.16",
    },
    fr: {
      _title: "YikeTranslator — Traducteur léger de sélection et capture pour Windows",
      brand: "YikeTranslator",
      nav_features: "Fonctions",
      nav_preview: "Aperçu",
      nav_compare: "Comparer",
      nav_usage: "Démarrer",
      nav_faq: "FAQ",
      nav_download: "Télécharger",
      hero_badge: "Dernière v0.1.16 · Conçu nativement avec Tauri v2",
      hero_h1_1: "Sélectionnez pour traduire,",
      hero_h1_2: "capturez pour comprendre.",
      hero_sub:
        "Un traducteur de bureau léger (~5 Mo) : barre flottante sans perte de focus, OCR hors ligne natif Windows et traduction gratuite sans clé API.",
      hero_dl: "Télécharger pour Windows",
      hero_src: "Voir sur GitHub",
      hero_m1: "✓ Open source · Sans clé API",
      hero_m2: "✓ OCR hors ligne Windows 10 / 11",
      hero_m3: "✓ Mises à jour signées intégrées",
      theme_light: "Clair",
      theme_dark: "Sombre",
      feat_title: "Chaque détail pensé pour votre flux de travail",
      feat_sub: "Discret et efficace dans les navigateurs, éditeurs et champs de saisie.",
      f1_t: "Barre flottante sans voler le focus",
      f1_d: "Sélectionnez un mot pour afficher la barre compacte (Traduire / Copier / Coller). Grâce à <code>WS_EX_NOACTIVATE</code>, continuez à taper ou coller dans vos champs web.",
      f2_t: "Presse-papiers protégé",
      f2_d: "Verrou global et sauvegarde complète du texte et des captures d'écran. Supprime automatiquement les caractères invisibles issus du web.",
      f3_t: "OCR hors ligne natif Windows",
      f3_d: "Basé sur <code>Windows.Media.Ocr</code> sans modèle lourd ni clé API. Possibilité de basculer vers des LLM de vision compatibles OpenAI.",
      f4_t: "Double moteur gratuit",
      f4_d: "Google Translate gratuit avec bascule automatique vers MyMemory. Compatible OpenAI, Qwen-VL et Ollama local.",
      f5_t: "Thème synchronisé sur toutes les fenêtres",
      f5_d: "Fenêtre principale, barre flottante et popup synchronisées en modes Clair, Sombre et Système.",
      f6_t: "Mises à jour signées et démarrage auto",
      f6_d: "Vérification ed25519 via <code>tauri-plugin-updater</code> et restauration automatique du lancement avec Windows après mise à jour.",
      prev_title: "Sobre et net dans chaque fenêtre",
      prev_sub: "Changez de thème pour comparer les modes clair et sombre en temps réel.",
      p1_t: "Barre de sélection flottante",
      p1_d: "Capsule 116×42 sans bordure grise Windows 11. Masquage automatique dès que vous tapez ou cliquez à l'extérieur.",
      p2_t: "Popup de traduction",
      p2_d: "Épinglage, édition du texte source, fusion des retours à la ligne, lecture vocale et changement de moteur.",
      cmp_title: "Léger, sans compromis",
      cmp_sub: "Comparaison avec les traducteurs bureautiques traditionnels.",
      use_title: "Prêt en trois étapes",
      use_sub: "Fonctionne immédiatement avec des raccourcis naturels.",
      s1_t: "Télécharger et installer",
      s1_d: "Récupérez l'installeur <code>.exe</code> ou <code>.msi</code> depuis Releases. Se réduit dans la barre des tâches.",
      s2_t: "Sélectionner pour traduire",
      s2_d: "Sélectionnez du texte pour afficher la barre, ou appuyez sur <kbd>Alt</kbd> + <kbd>D</kbd>.",
      s3_t: "Capture OCR hors ligne",
      s3_d: "Appuyez sur <kbd>Alt</kbd> + <kbd>S</kbd> et glissez pour reconnaître et traduire instantanément hors ligne.",
      faq_title: "Questions fréquentes",
      cta_title: "Rendez chaque lecture plus fluide",
      cta_sub: "Téléchargez YikeTranslator pour une traduction rapide et discrète.",
      cta_btn: "Télécharger v0.1.16",
    },
  };

  // 保存原始中文文案
  const I18N_ZH = { _title: document.title };
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    I18N_ZH[el.getAttribute("data-i18n")] = el.innerHTML;
  });

  function resolveLangCode(raw) {
    if (!raw) return null;
    const lc = raw.toLowerCase();
    if (lc.startsWith("zh")) return "zh-CN";
    if (lc.startsWith("en")) return "en";
    if (lc.startsWith("ja")) return "ja";
    if (lc.startsWith("ko")) return "ko";
    if (lc.startsWith("es")) return "es";
    if (lc.startsWith("fr")) return "fr";
    return null;
  }

  function applyLang(lang, persist) {
    const normalized = resolveLangCode(lang) || "zh-CN";
    const dict = normalized === "zh-CN" ? I18N_ZH : I18N[normalized] || I18N_ZH;
    root.setAttribute("lang", normalized);
    document.title = dict._title || I18N_ZH._title;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (dict[key] !== undefined) {
        el.innerHTML = dict[key];
      }
    });
    if (langCurrent) {
      langCurrent.textContent = LANG_LABELS[normalized] || "简体中文";
    }
    document.querySelectorAll(".lang-option").forEach((opt) => {
      const active = opt.getAttribute("data-lang") === normalized;
      opt.classList.toggle("active", active);
      opt.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (persist) {
      try {
        localStorage.setItem("yike-pages-lang", normalized);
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

  // 初始化主题
  let initialDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    const saved = localStorage.getItem("yike-pages-theme");
    if (saved === "dark") initialDark = true;
    if (saved === "light") initialDark = false;
  } catch (_) {}
  applyTheme(initialDark, false);

  // 初始化语言（URL ?lang= -> 本地记忆 -> 浏览器语言自动识别 -> 默认 zh-CN）
  let initialLang = null;
  try {
    initialLang = resolveLangCode(new URLSearchParams(window.location.search).get("lang"));
    if (!initialLang) {
      initialLang = resolveLangCode(localStorage.getItem("yike-pages-lang"));
    }
  } catch (_) {}
  if (!initialLang) {
    initialLang = resolveLangCode(navigator.language) || "zh-CN";
  }
  applyLang(initialLang, false);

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

    document.querySelectorAll(".lang-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        const chosen = opt.getAttribute("data-lang");
        if (chosen) applyLang(chosen, true);
        closeMenu();
      });
    });

    document.addEventListener("click", (e) => {
      if (!langDropdown.contains(e.target)) closeMenu();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      applyTheme(!root.classList.contains("dark"), true);
    });
  }

  document.querySelectorAll(".switch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const isDark = btn.getAttribute("data-theme") === "dark";
      applyTheme(isDark, true);
    });
  });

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
