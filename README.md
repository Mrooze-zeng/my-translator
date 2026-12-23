<p align="center">
  <img src="src-tauri/icons/icon.png" width="84" height="84" alt="译刻翻译 Logo" />
</p>

<h1 align="center">译刻翻译（YikeTranslator）</h1>

<p align="center">
  一款轻量、优雅的桌面划词与截图翻译软件，基于 <strong>Tauri v2 + React + TypeScript + Tailwind CSS</strong> 构建。
</p>

<p align="center">
  <a href="https://mrooze-zeng.github.io/yike-translator/">
    <img src="https://img.shields.io/badge/官网-GitHub%20Pages-4f46e5?style=flat-square" alt="Website" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yike-translator/releases/latest">
    <img src="https://img.shields.io/github/v/release/Mrooze-zeng/yike-translator?style=flat-square&color=059669" alt="Latest Release" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yike-translator/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Mrooze-zeng/yike-translator/release.yml?style=flat-square&label=build" alt="Build Status" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yike-translator/actions/workflows/pages.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Mrooze-zeng/yike-translator/pages.yml?style=flat-square&label=pages" alt="Pages Status" />
  </a>
</p>

<p align="center">
  <a href="https://mrooze-zeng.github.io/yike-translator/">产品官网</a> ·
  <a href="https://github.com/Mrooze-zeng/yike-translator/releases/latest">下载最新版本</a> ·
  <a href="https://github.com/Mrooze-zeng/yike-translator/issues">反馈问题</a>
</p>

---

## 界面预览

### 主界面

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![浅色模式](docs/screenshots/main-light.png) | ![深色模式](docs/screenshots/main-dark.png) |

### 划词悬浮栏（翻译 / 复制 / 粘贴）

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![划词悬浮栏 浅色](docs/screenshots/toolbar-light.png) | ![划词悬浮栏 深色](docs/screenshots/toolbar-dark.png) |

### 翻译结果弹窗

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![翻译结果弹窗 浅色](docs/screenshots/popup-light.png) | ![翻译结果弹窗 深色](docs/screenshots/popup-dark.png) |

---

## 核心特色

- **划词即弹 · 永久不抢焦点**
  - 鼠标拖拽划词或双击选词后，自动在光标上方弹出 `116×42` 紧凑无外框胶囊条（**翻译 / 复制 / 粘贴**）。
  - 启用 `focusable: false`（Windows `WS_EX_NOACTIVATE`），在网页 `<input>`、编辑器等输入框内划词不会抢走焦点，可直接打字替换、退格删除或 `Ctrl+V` 粘贴。
  - 点击悬浮栏外部或按下任意输入 / 退格 / 删除 / 回车 / 空格 / `Esc` 键即自动隐藏。
- **剪贴板零污染保护**
  - 划词取词全局互斥锁（`SELECTION_LOCK`）避免并发竞态与哨兵误读，完整备份并恢复纯文本与截图图片。
  - 自动清理从网页复制的零宽/不可见控制字符与多余空白行，点击「复制」时以纯文本写入，避免夹带 HTML 富文本隐藏样式。
- **截图翻译（默认 Windows 本地离线 OCR）**
  - 全屏拖拽框选任意区域，**默认调用 Windows 10/11 系统原生离线 OCR（`Windows.Media.Ocr`）**，免 API Key、免下载模型，识别后交由默认翻译引擎翻译。
  - 同时支持切换为 **OpenAI 兼容视觉大模型 OCR**（适合竖排、复杂表格等场景）。
- **免 Key 免费双引擎翻译**
  - 内置 Google 免费翻译接口，异常时自动兜底 MyMemory 免费接口；也支持切换到 OpenAI 兼容接口。
- **深浅色主题、开机自愈与在线热更新**
  - 支持 **跟随系统 / 浅色模式 / 深色模式** 多窗口实时同步切换。
  - 支持 **开机自动启动**，应用启动时自动校验并恢复注册表项，覆盖更新后偏好不丢失。
  - 集成基于 **`tauri-plugin-updater`** 的 ed25519 签名校验在线热更新，可在「偏好设置 → 软件更新」一键升级并重启。
- **本地历史记录与系统托盘**
  - 自动保存最近 100 条翻译记录，支持关键字搜索、复制、单条删除与清空；关闭主窗口最小化至系统托盘常驻。

---

## 下载与使用

前往 [产品官网](https://mrooze-zeng.github.io/yike-translator/) 或 [Releases 页面](https://github.com/Mrooze-zeng/yike-translator/releases/latest) 下载最新的 Windows 安装包（`.exe` / `.msi`，约 5 MB）。

> 提示：已安装 `v0.1.3` 及以上版本的用户，可直接在软件「偏好设置 → 软件更新」中一键在线升级。

### 默认快捷键

| 操作 | 快捷键 |
| :--- | :--- |
| 划词翻译 / 弹出动作条 | `Alt + D` |
| 截图框选翻译 | `Alt + S` |
| 主窗口 / 弹窗快速重译 | `Ctrl + Enter` |
| 取消截图或关闭悬浮栏 | `Esc` |

---

## 视觉大模型 OCR 配置（可选）

默认离线 OCR 无需任何配置。如需切换到视觉大模型，打开主界面「偏好设置 → 截图 OCR 识别方案 → 视觉大模型 OCR（API）」，内置快捷预设：

- **OpenAI**：`https://api.openai.com/v1` / `gpt-4o-mini`
- **通义千问 Qwen-VL**：`https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-vl-plus`
- **硅基流动**：`https://api.siliconflow.cn/v1` / `Qwen/Qwen2.5-VL-7B-Instruct`
- **Ollama 本地**：`http://localhost:11434/v1` / `llava`

所有配置与 API Key 仅存储在本地应用配置目录（`config.json`）。

---

## 本地开发与构建

环境要求：Node.js 18+、Rust 工具链、Windows 需安装 Visual Studio **「使用 C++ 的桌面开发」**（MSVC `link.exe`）。

```bash
# 1. 克隆仓库（Windows 下建议放在 NTFS 本地目录，避免 WSL 映射盘不支持文件监听）
git clone https://github.com/Mrooze-zeng/yike-translator.git
cd yike-translator

# 2. 安装前端依赖
npm install

# 3. 启动桌面端开发调试
npm run tauri dev

# 4. 构建发布安装包
npm run tauri build
```

---

## 项目结构

```text
yike-translator/
├── .github/workflows/
│   ├── release.yml              # Windows 安装包构建与签名发布
│   └── pages.yml                # GitHub Pages 自动部署
├── docs/                        # GitHub Pages 产品官网与截图资源
│   ├── index.html
│   ├── styles.css
│   ├── script.js
│   ├── assets/logo.png
│   └── screenshots/
│       ├── main-light.png / main-dark.png
│       ├── toolbar-light.png / toolbar-dark.png
│       └── popup-light.png / popup-dark.png
├── src/
│   ├── App.tsx                  # 多窗口路由
│   ├── hooks/useTheme.ts        # 深浅色与跟随系统同步
│   ├── types/index.ts           # 类型定义
│   ├── utils/languages.ts       # 语言与引擎名称映射
│   └── components/
│       ├── MainWindow.tsx       # 主界面（翻译 / 历史 / 设置 / 更新）
│       ├── SelectionToolbar.tsx # 划词悬浮动作条（不抢焦点）
│       ├── TranslatorPopup.tsx  # 翻译结果悬浮卡片
│       └── ScreenshotOverlay.tsx# 全屏截图框选遮罩
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/default.json
    ├── icons/                   # 统一蓝紫渐变 Sparkles 多尺寸图标
    └── src/
        ├── lib.rs               # 入口、托盘、快捷键、开机启动自愈与热更新
        ├── config.rs            # 配置持久化
        ├── history.rs           # 历史记录持久化
        ├── mouse_watch.rs       # 鼠标划词监听、输入框避让与自动隐藏
        ├── selection.rs         # 选区互斥读取、零宽字符清理与剪贴板恢复
        ├── offline_ocr.rs       # Windows 原生离线 OCR（Windows.Media.Ocr）
        ├── screenshot.rs        # 截屏与区域裁剪
        └── translator.rs        # 免费翻译 + OpenAI 兼容视觉 OCR
```
