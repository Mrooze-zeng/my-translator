<p align="center">
  <img src="src-tauri/icons/icon.png" width="84" height="84" alt="译刻翻译 Logo" />
</p>

<h1 align="center">译刻翻译（YikeTranslator）</h1>

<p align="center">
  一款轻量、优雅的桌面划词与截图翻译软件，基于 <strong>Tauri v2 + React + TypeScript + Tailwind CSS</strong> 构建。
</p>

<p align="center">
  <a href="https://github.com/Mrooze-zeng/yike-translator/releases/latest">
    <img src="https://img.shields.io/github/v/release/Mrooze-zeng/yike-translator?style=flat-square&color=4f46e5" alt="Latest Release" />
  </a>
  <a href="https://github.com/Mrooze-zeng/yike-translator/actions">
    <img src="https://img.shields.io/github/actions/workflow/status/Mrooze-zeng/yike-translator/release.yml?style=flat-square" alt="Build Status" />
  </a>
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

## 核心功能

- **划词即弹动作条（免快捷键）**
  - 鼠标拖拽划词或双击选词后，自动在光标上方弹出紧凑无边框胶囊条（**翻译 / 复制 / 粘贴**）。
  - **输入框智能避让**：自动检测光标插入符（Caret）、可编辑控件及终端窗口，在输入框内划词不会抢焦点或打断输入。
  - **剪贴板安全保护**：完整备份并恢复文本与截图图片，避免污染或清空剪贴板中的截图。
- **划词翻译（默认 `Alt+D`）**
  - 支持「弹出动作条」与「直接弹出翻译卡片」两种模式。
  - 翻译卡片支持置顶钉住、可编辑原文重译、合并换行、朗读、语言互换与引擎切换。
- **截图翻译（默认 `Alt+S`）**
  - 全屏拖拽框选任意区域，**默认使用 Windows 系统原生离线 OCR（`Windows.Media.Ocr`）**，免 API Key、离线秒识别后交由默认翻译引擎翻译。
  - 同时支持切换为 **OpenAI 兼容视觉大模型 OCR**（适合竖排、复杂排版等场景）。
- **免费在线翻译开箱即用**
  - 内置 Google 免费翻译接口，失败时自动兜底 MyMemory 免费接口；也支持切换到 OpenAI 兼容接口。
- **主题、开机启动与热更新**
  - 支持 **跟随系统 / 浅色模式 / 深色模式** 实时多窗口同步切换。
  - 支持 **开机自动启动** 与系统托盘常驻。
  - 支持基于 **`tauri-plugin-updater`** 的签名校验在线热更新（可在「偏好设置 → 软件更新」一键检查并升级）。
- **本地历史记录**
  - 自动保存最近 100 条翻译记录，支持按关键字搜索、复制、单条删除与清空。

---

## 下载与安装

前往 [Releases 页面](https://github.com/Mrooze-zeng/yike-translator/releases/latest) 下载最新的 Windows 安装包（`.exe` / `.msi`），安装后即可使用。

> 提示：已安装 `v0.1.3` 及以上版本的用户，可直接在软件「偏好设置 → 软件更新」中一键在线升级。

---

## 截图翻译（视觉 OCR）配置

打开主界面左侧「偏好设置」→「视觉大模型 OCR」，内置快捷预设：

- **OpenAI**：`https://api.openai.com/v1` / `gpt-4o-mini`
- **通义千问 Qwen-VL**：`https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-vl-plus`
- **硅基流动**：`https://api.siliconflow.cn/v1` / `Qwen/Qwen2.5-VL-7B-Instruct`
- **Ollama 本地**：`http://localhost:11434/v1` / `llava`

填入对应的 `API Key` 并保存即可使用。所有配置与 API Key 仅存储在本地应用配置目录（`config.json`）。

---

## 本地开发与构建

环境要求：Node.js 18+、Rust 工具链、Windows 需安装 Visual Studio **「使用 C++ 的桌面开发」**（MSVC `link.exe`）。

```bash
# 1. 克隆仓库（Windows 下建议放在 NTFS 本地目录）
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
├── docs/screenshots/            # README 预览截图
├── src/
│   ├── App.tsx                  # 多窗口路由
│   ├── hooks/useTheme.ts        # 深浅色与跟随系统同步
│   ├── types/index.ts           # 类型定义
│   ├── utils/languages.ts       # 语言与引擎名称映射
│   └── components/
│       ├── MainWindow.tsx       # 主界面（翻译 / 历史 / 设置 / 更新）
│       ├── SelectionToolbar.tsx # 划词悬浮动作条
│       ├── TranslatorPopup.tsx  # 翻译结果悬浮卡片
│       └── ScreenshotOverlay.tsx# 全屏截图框选遮罩
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/default.json
    ├── icons/                   # 统一蓝紫渐变 Sparkles 图标
    └── src/
        ├── lib.rs               # 入口、托盘、快捷键、自动启动与热更新
        ├── config.rs            # 配置持久化
        ├── history.rs           # 历史记录持久化
        ├── mouse_watch.rs       # 鼠标划词监听与输入框避让
        ├── selection.rs         # 选区读取与剪贴板安全恢复
        ├── screenshot.rs        # 截屏与区域裁剪
        └── translator.rs        # 免费翻译 + OpenAI 兼容视觉 OCR
```
