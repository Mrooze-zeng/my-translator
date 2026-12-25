# Xcode Cloud 打包 macOS 指南（Light Translator）

> 提示：项目目前已在 GitHub Actions（`.github/workflows/release.yml`）内置免费的 `macos-latest` Universal 双架构自动打包与签名发布。若你希望改用 **Xcode Cloud** 构建 macOS 包，请按以下步骤完成一次性接入。

## 已预置的仓库文件

- `ci_scripts/ci_post_clone.sh`：Xcode Cloud 克隆仓库后自动安装 Node.js 22、Rust 工具链（含 `aarch64-apple-darwin` 与 `x86_64-apple-darwin` 目标），安装前端依赖并执行 `npm run tauri build -- --target universal-apple-darwin --bundles app,dmg`。
- `ci_scripts/ci_post_xcodebuild.sh`：构建完成后汇总 `.app` / `.dmg` 产物路径。
- `.gitattributes`：强制 `*.sh` 使用 LF 换行符，避免 Windows 编辑后导致 macOS runner 执行失败。

## 为什么还需要一个 Xcode 壳工程（`.xcodeproj`）？

Xcode Cloud 仅能识别包含 `.xcodeproj` 或 `.xcworkspace` 与共享 Scheme（Shared Scheme）的仓库；Tauri v2 默认是 Cargo + Node 项目，不包含原生 `.xcodeproj`。

## 在 Mac 上一次性创建壳工程（约 1 分钟）

1. 在 Mac 上打开 Xcode，选择 **File → New → Project → macOS → App**（或 **Other → Aggregate**），将工程保存到仓库根目录下的 `macos-xcode-wrapper/`。
2. 在 Target 的 **Build Phases** 中添加 **Run Script Phase**：
   ```sh
   APP_SRC="$SRCROOT/../src-tauri/target/universal-apple-darwin/release/bundle/macos/Light Translator.app"
   if [ -d "$APP_SRC" ]; then
     rm -rf "$TARGET_BUILD_DIR/$FULL_PRODUCT_NAME"
     cp -R "$APP_SRC" "$TARGET_BUILD_DIR/$FULL_PRODUCT_NAME"
   fi
   ```
3. 勾选 Scheme 的 **Shared**（`Manage Schemes → Shared`），然后提交并推送 `macos-xcode-wrapper/`。
4. 在 **App Store Connect → Xcode Cloud** 创建 Workflow：
   - 选择该共享 Scheme 与 `macOS` 平台；
   - 触发条件设为 Tag 匹配 `v*`（或手动触发）。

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
