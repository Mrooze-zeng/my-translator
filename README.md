# 译刻翻译（Tauri v2 桌面划词与截图翻译）

一款轻量的跨平台桌面翻译工具（Windows 优先），基于 **Tauri v2 + React + TypeScript + Tailwind CSS** 构建。

## 核心功能

- **划词动作条与划词翻译（默认 `Alt+D`）**：在任意应用中选中文字后按下快捷键，默认在鼠标上方弹出深色胶囊动作条，提供 **翻译** 与 **复制** 两个快捷选项（也可在设置中切换为「直接弹出翻译结果」）。
- **截图翻译（默认 `Alt+S`）**：全屏框选屏幕区域，调用 OpenAI 兼容视觉大模型 API 识别文字并直接翻译。
- **免费在线翻译开箱即用**：内置 Google 免费翻译接口，失败时自动兜底 MyMemory 免费接口，无需 API Key。
- **多窗口与系统托盘**：
  - `main`：主界面（双栏手动翻译、历史记录搜索管理、全局快捷键与 OCR 设置）
  - `popup`：无边框置顶悬浮结果窗（支持拖拽、钉住、换源重译、朗读、失焦自动隐藏）
  - `screenshot`：全屏截图框选遮罩（实时尺寸显示、右键或 `Esc` 取消）
  - 关闭主窗口时隐藏至系统托盘，全局快捷键持续可用。
- **本地历史记录**：自动保存最近 100 条翻译记录（支持手动/划词/截图标签筛选、搜索、复制、删除与清空）。

## 运行环境要求

- Node.js 18+
- Rust 工具链（`rustup` / `cargo`）
- Windows：WebView2 运行时（Windows 10/11 通常已自带）

## 快速开始

```bash
# 1. 安装前端依赖
npm install

# 2. 启动桌面端开发模式
npm run tauri dev

# 3. 构建发布安装包
npm run tauri build
```

> 提示：如需更换应用图标，准备一张 1024×1024 的 PNG 图片后执行：
> ```bash
> npx tauri icon path/to/your-icon.png
> ```

## 截图翻译（视觉 OCR）配置

打开主界面左侧「偏好设置」→「视觉大模型 OCR」，内置快捷预设：

- **OpenAI**：`https://api.openai.com/v1` / `gpt-4o-mini`
- **通义千问 Qwen-VL**：`https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-vl-plus`
- **硅基流动**：`https://api.siliconflow.cn/v1` / `Qwen/Qwen2.5-VL-7B-Instruct`
- **Ollama 本地**：`http://localhost:11434/v1` / `llava`

填入对应的 `API Key` 并保存即可使用截图翻译。所有配置与 API Key 仅存储在本地应用配置目录（`config.json`）。

## 项目结构

```text
my-translator/
├── src/
│   ├── App.tsx                  # 按窗口 label 路由
│   ├── types/index.ts           # 数据结构定义
│   ├── utils/languages.ts       # 语言与引擎名称映射
│   └── components/
│       ├── MainWindow.tsx       # 主界面
│       ├── TranslatorPopup.tsx  # 划词/截图悬浮结果窗
│       └── ScreenshotOverlay.tsx# 全屏截图框选遮罩
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/default.json
    └── src/
        ├── lib.rs               # 入口、托盘、全局快捷键与 commands
        ├── config.rs            # 配置持久化
        ├── history.rs           # 历史记录持久化
        ├── selection.rs         # 模拟复制划词取词
        ├── screenshot.rs        # 截屏与区域裁剪
        └── translator.rs        # 免费翻译 + OpenAI 兼容视觉 OCR
```
