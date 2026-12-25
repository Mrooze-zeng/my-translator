#!/bin/sh
set -euo pipefail

# Xcode Cloud post-xcodebuild hook for Light Translator
REPO_ROOT="${CI_PRIMARY_REPOSITORY_PATH:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$REPO_ROOT"

TAURI_TARGET="${TAURI_TARGET:-universal-apple-darwin}"
BUNDLE_DIR="src-tauri/target/$TAURI_TARGET/release/bundle"

echo "=== [Xcode Cloud] Post-xcodebuild summary ==="
if [ -d "$BUNDLE_DIR" ]; then
  find "$BUNDLE_DIR" -maxdepth 3 -type f -o -type d | sort
else
  echo "Bundle directory not found at $BUNDLE_DIR"
fi

# Optional: copy DMG into CI_ARCHIVE_PATH or DerivedData export dir if present
if [ -n "${CI_AD_HOC_SIGNED_APP_PATH:-}" ] && [ -d "$BUNDLE_DIR/dmg" ]; then
  echo "DMG outputs ready in $BUNDLE_DIR/dmg"
fi
