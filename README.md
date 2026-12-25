<p align="center">
  <img src="docs/assets/logo.svg" width="84" height="84" alt="轻译 Light Translator Logo" />
</p>

<h1 align="center">轻译 · Light Translator</h1>

<p align="center">
  一款轻量、免费、开源、无需订阅的跨平台桌面划词与截图翻译软件（支持 <strong>Windows / macOS</strong>），可接入本地大模型，基于 <strong>Tauri v2 + React + TypeScript + Tailwind CSS</strong> 构建。
</p>

<p align="center">
  <a href="https://mrooze-zeng.github.io/yikra/">
    <img src="https://img.shields.io/badge/官网-GitHub%20Pages-4f46e5?style=flat-square" alt="Website" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yikra/releases/latest">
    <img src="https://img.shields.io/github/v/release/Mrooze-zeng/yikra?style=flat-square&color=059669" alt="Latest Release" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yikra/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Mrooze-zeng/yikra/release.yml?style=flat-square&label=build" alt="Build Status" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yikra/actions/workflows/pages.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Mrooze-zeng/yikra/pages.yml?style=flat-square&label=pages" alt="Pages Status" />
  </a>
</p>

<p align="center">
  <a href="https://mrooze-zeng.github.io/yikra/">产品官网</a> ·
  <a href="https://mrooze-zeng.github.io/yikra/poster.html">矢量推广海报</a> ·
  <a href="https://github.com/Mrooze-zeng/yikra/releases/latest">下载最新版本</a> ·
  <a href="https://github.com/Mrooze-zeng/yikra/issues">反馈问题</a>
</p>

---

## 界面预览

### 主界面

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![浅色模式](docs/screenshots/main-light.svg) | ![深色模式](docs/screenshots/main-dark.svg) |

### 划词悬浮栏（翻译 / 复制 / 粘贴）

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![划词悬浮栏 浅色](docs/screenshots/toolbar-light.svg) | ![划词悬浮栏 深色](docs/screenshots/toolbar-dark.svg) |

### 翻译结果弹窗

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![翻译结果弹窗 浅色](docs/screenshots/popup-light.svg) | ![翻译结果弹窗 深色](docs/screenshots/popup-dark.svg) |

### 剪贴板历史（文本 + 图片）

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![剪贴板历史 浅色](docs/screenshots/clipboard-light.svg) | ![剪贴板历史 深色](docs/screenshots/clipboard-dark.svg) |

### 快捷剪贴板浮窗（类似 `Win + V`，默认 `Alt + V`）

| 浅色模式 | 深色模式 |
| :---: | :---: |
| ![快捷剪贴板浮窗 浅色](docs/screenshots/clipboard-popup-light.svg) | ![快捷剪贴板浮窗 深色](docs/screenshots/clipboard-popup-dark.svg) |

---

## 核心特色

- **划词即弹 · 永久不抢焦点**
  - 鼠标拖拽划词或双击选词后，自动在光标上方弹出 `116×42` 紧凑无外框胶囊条（**翻译 / 复制 / 粘贴**）。
  - 启用 `focusable: false`（Windows `WS_EX_NOACTIVATE`），在网页 `<input>`、编辑器等输入框内划词不会抢走焦点，可直接打字替换、退格删除或 `Ctrl+V` 粘贴。
  - 点击悬浮栏外部或按下任意输入 / 退格 / 删除 / 回车 / 空格 / `Esc` 键即自动隐藏。
- **剪贴板零哨兵保护**
  - Windows 下采用原生 **`GetClipboardSequenceNumber()`**，macOS 下采用 **`NSPasteboard.changeCount`**（彻底移除哨兵写入），无选中内容时全程对剪贴板零写入，系统剪贴板历史保持绝对干净。
  - 全局互斥锁（`SELECTION_LOCK`）避免并发竞态，完整备份并恢复纯文本与截图图片；自动清理网页复制中的零宽/隐藏字符与多余空白行。
- **高清截图编辑、标注与马赛克打码**
  - 按 **`Alt + S`**（或点击左侧「**截图 / 标注**」）框选区域后，支持**拖动移动选区位置**（选中「移动」工具或直接拖动紧凑尺寸标签/边框，绝不遮挡截图）、**重新选取自动重置画板**（点击「重选」或点击遮罩空白处），选区过小时友好提示重新框选。
  - 内置矩形框、椭圆、箭头、画笔、**真实像素块马赛克打码**、文字批注、5 色/3 档粗细与 `Ctrl+Z` 撤销（最多 20 步）。
  - 一键 **OCR 翻译**、**复制高清 PNG 到剪贴板**，或自动保存到 `图片/LightTranslator/`。
- **截图翻译（Windows / macOS 原生离线 OCR）**
  - Windows 10/11 默认调用系统原生 **`Windows.Media.Ocr`**，macOS 11+ 默认调用系统原生 **Apple Vision (`VNRecognizeTextRequest`)**，免 API Key、免下载模型。
  - 内置 **2× / 3× Lanczos3 放大 + 灰度对比度锐化 + CJK 多余空格清理**，显著提升小字号与中文识别准确率。
  - 支持自动枚举并下拉切换系统已安装的多国 OCR 语言，提供 **一键打开系统语言设置**；也可随时切换 **OpenAI 兼容视觉大模型 OCR（含 Ollama 本地模型）**。
- **免 Key 多引擎国内直连优化**
  - 新增 **Microsoft Edge 免费翻译（中国大陆直连友好，免 Key，JWT 内存缓存 8 分钟）**；Google 双通道（`gtx` + `clients5`）缩短超时至 `4s` 防久等，失败自动按 **`Google → Edge（国内直连）→ MyMemory`** 链路兜底；也支持切换到 OpenAI 兼容接口。
- **深浅色主题、多语言界面、开机自愈与在线热更新**
  - 支持 **6 种界面语言（跟随系统 / 简体中文 / English / 日本語 / 한국어 / Español / Français）**，全窗口实时切换同步。
  - 支持 **跟随系统 / 浅色模式 / 深色模式** 多窗口实时同步切换。
  - 支持 **开机自动启动**，应用启动时自动校验并恢复注册表项，覆盖更新后偏好不丢失。
  - 支持 **不定时后台静默检测更新**（每 4~8 小时随机间隔），发现新版本时自动弹窗提醒；用户关闭后**本版本不再打扰**，直到下个新版本发布才会再次提醒。
  - 集成基于 **`tauri-plugin-updater`** 的 ed25519 签名校验在线热更新，Windows 开启 **`installMode: "quiet"` 后台静默安装**（不弹安装向导窗口），完成后自动重启。
- **本地翻译历史、系统剪贴板历史（文本 + 图片）、关于页与反馈入口**
  - 新增 **系统剪贴板历史监听**（零写入序列号检测，不影响系统复制与截图），自动记录最近 100 条复制的**文本与图片媒体**，支持搜索、按类型筛选、一键复制恢复、图片缩略图预览、发送到翻译页及随时暂停/恢复监听。
  - 新增类似 **`Win + V`** 的 **快捷剪贴板浮窗**（默认 **`Alt + V`** 呼出，支持拖动头部/底部移动窗口、原生失焦自动隐藏、即时搜索、键盘 `↑↓` 选择、`Enter` 一键回贴与 `Esc` 退出）；内置 **40 张 LRU 图片内存缓存**，零写入序列号监听不干扰系统复制与截图。
  - 全部全局快捷键支持 **直接按键录入** 与 **单项 / 全部一键恢复默认**。
  - 自动保存最近 100 条翻译记录，支持关键字搜索、复制、单条删除与清空；关闭主窗口最小化至系统托盘常驻。
  - 内置精致 **关于 / 反馈** 页面与侧边栏 **提交 GitHub Issue** 快捷入口，直达问题反馈、仓库主页、官网与在线检查更新。

---

## 下载与使用

前往 [产品官网](https://mrooze-zeng.github.io/yikra/) 或 [Releases 页面](https://github.com/Mrooze-zeng/yikra/releases/latest) 下载对应平台安装包：

- **Windows**：`.exe` / `.msi` 安装包（约 5 MB）
- **macOS**：`.dmg` 安装包（支持 **Apple Silicon `arm64`** 与 **Intel `x64`**，macOS 11+）

> 提示：
> - macOS 首次运行时，请在「系统设置 → 隐私与安全性」中授予 **辅助功能**（用于划词复制）和 **屏幕录制**（用于截图翻译）权限。
> - 已安装 `v0.1.3` 及以上版本的用户，可直接在软件「偏好设置 → 软件更新」中一键在线升级。

### 默认快捷键

| 操作 | 快捷键 |
| :--- | :--- |
| 划词翻译 / 弹出动作条 | `Alt + D` |
| 截图框选 / 标注 / 打码 / 翻译 | `Alt + S` |
| 呼出快捷剪贴板浮窗（类似 `Win+V`） | `Alt + V`（支持录制自定义 & 恢复默认） |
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

环境要求：Node.js 18+、Rust 工具链；Windows 需安装 Visual Studio **「使用 C++ 的桌面开发」**（MSVC `link.exe`）；macOS 需安装 Xcode Command Line Tools。

```bash
# 1. 克隆仓库（Windows 下建议放在 NTFS 本地目录，避免 WSL 映射盘不支持文件监听）
git clone https://github.com/Mrooze-zeng/yikra.git
cd yikra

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
yikra/
├── .github/workflows/
│   ├── release.yml              # Windows & macOS 双架构安装包构建与签名发布
│   └── pages.yml                # GitHub Pages 自动部署
├── docs/                        # GitHub Pages 产品官网与截图资源
│   ├── index.html
│   ├── styles.css
│   ├── script.js
│   ├── assets/logo.png
│   └── screenshots/
│       ├── main-light.svg / main-light.png
│       ├── main-dark.svg
│       ├── toolbar-light.svg / toolbar-dark.svg
│       ├── popup-light.svg / popup-dark.svg
│       ├── clipboard-light.svg / clipboard-dark.svg
│       └── clipboard-popup-light.svg / clipboard-popup-dark.svg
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
    ├── icons/                   # 统一多尺寸图标（含 .ico / .icns / .png）
    ├── Info.plist               # macOS 屏幕录制与辅助功能权限说明
    └── src/
        ├── lib.rs               # 入口、托盘、快捷键、开机启动自愈与热更新
        ├── config.rs            # 配置持久化
        ├── history.rs           # 历史记录持久化
        ├── mouse_watch.rs       # 鼠标划词监听、输入框避让与自动隐藏（Windows / macOS）
        ├── selection.rs         # 选区互斥读取、零宽字符清理与剪贴板恢复（Windows / macOS）
        ├── offline_ocr.rs       # 系统原生离线 OCR（Windows.Media.Ocr / Apple Vision）
        ├── screenshot.rs        # 截屏与区域裁剪
        └── translator.rs        # 免费翻译 + OpenAI 兼容视觉 OCR
```
