# Xcode Cloud 打包 macOS 指南（Light Translator）

> 提示：项目目前已在 GitHub Actions（`.github/workflows/release.yml`）内置免费的 `macos-latest` Universal 双架构自动打包与签名发布。若你希望改用 **Xcode Cloud** 构建 macOS 包，请按以下步骤完成一次性接入。

## 已预置的仓库文件

- `Light Translator.xcodeproj/`：已预置在仓库根目录的极简 Xcode 壳工程（含共享 Scheme `Light Translator`），无需本地 Mac 即可被 Xcode Cloud 直接识别。
- `ci_scripts/ci_post_clone.sh`：Xcode Cloud 克隆仓库后自动安装 Node.js 22、Rust 工具链（含 `aarch64-apple-darwin` 与 `x86_64-apple-darwin` 目标），安装前端依赖并执行 `npm run tauri build -- --target universal-apple-darwin --bundles app,dmg`。
- `ci_scripts/ci_post_xcodebuild.sh`：构建完成后汇总 `.app` / `.dmg` 产物路径。
- `.gitattributes`：强制 `*.sh` 使用 LF 换行符，避免 Windows 编辑后导致 macOS runner 执行失败。

## 为什么只需要在 Xcode Cloud 网页端配置？

仓库根目录已直接包含 `Light Translator.xcodeproj` 与共享 Scheme（`xcshareddata/xcschemes/Light Translator.xcscheme`），且 `ci_scripts/` 与其同级，Xcode Cloud 会自动识别并执行。

## App Store Connect → Xcode Cloud 配置步骤

1. 关联 GitHub 仓库 `Mrooze-zeng/yikra`。
2. 选择项目 `Light Translator.xcodeproj`、共享 Scheme **`Light Translator`** 与 **`macOS`** 平台。
3. **Start Conditions**：设为 Tag 匹配 `v*`（或手动触发）。
4. **Actions**：添加 **Archive** → Platform 选 `macOS`，Deployment Preparation 选 `None`（仅打包测试/内部分发时）。
5. 如需热更新签名，在 **Environment Variables** 中添加下方 Secret。

## 推荐环境变量（Xcode Cloud → Workflow → Environment）

| 变量名 | 说明 | 是否必填 |
| :--- | :--- | :--- |
| `TAURI_TARGET` | 默认 `universal-apple-darwin`（同时兼容 Apple Silicon 与 Intel） | 否 |
| `TAURI_BUNDLES` | 默认 `app,dmg` | 否 |
| `TAURI_SIGNING_PRIVATE_KEY` | 在线热更新 ed25519 私钥（勾选 Secret） | 启用热更新签名时必填 |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | 私钥密码（勾选 Secret） | 如有密码则必填 |
| `SKIP_TAURI_BUILD` | 设为 `1` 可仅快速验证壳工程 Scheme | 否 |

## 常见注意事项

- **确保脚本可执行权限**：在 macOS / Linux 下如遇权限错误，可执行 `git update-index --chmod=+x ci_scripts/ci_post_clone.sh ci_scripts/ci_post_xcodebuild.sh` 后推送。
- **签名与公证（Notarization）**：如果需要在 macOS 上无“无法验证开发者”弹窗运行，需在 Xcode Cloud 中绑定 Apple Developer 证书（`Developer ID Application`），或继续在 GitHub Actions 配置 `APPLE_CERTIFICATE` / `APPLE_ID` 环境变量完成公证。
