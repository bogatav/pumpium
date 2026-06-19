#!/usr/bin/env bash
#
# build-mac.sh — Build + ad-hoc sign a distributable macOS DMG for Pumpium.
#
# Why this exists instead of plain `npm run build:mac`:
#   1. electron-builder with `identity: null` SKIPS code signing, leaving the
#      bundle unsigned ("code object is not signed at all"). On recent macOS an
#      unsigned app can refuse to launch — so we ad-hoc sign it here.
#   2. GitHub's Electron release CDN is often unreachable on this network, so we
#      download Electron from a fast mirror (npmmirror).
#   3. A stale corporate proxy ($HTTPS_PROXY) that only resolves on VPN breaks
#      the download; if it's unreachable we build with a direct connection.
#
# Result: dist/<name>-<version>-universal.dmg — open it and drag the app into
# Applications. Built locally, so it has no quarantine flag and opens without a
# Gatekeeper prompt.
#
# Usage:  ./scripts/build-mac.sh        (or: npm run dist:mac)
# Override the mirror if needed:  ELECTRON_MIRROR=https://github.com/electron/electron/releases/download/ ./scripts/build-mac.sh

set -euo pipefail

# Always run from the repo root (this script lives in scripts/).
cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# --- Sanity checks -----------------------------------------------------------
[ "$(uname)" = "Darwin" ] || { echo "✗ This builds a macOS app and must run on macOS." >&2; exit 1; }
command -v node >/dev/null || { echo "✗ node not found on PATH." >&2; exit 1; }
[ -f package.json ]       || { echo "✗ package.json not found — run from the Pumpium repo." >&2; exit 1; }

NAME="$(node -p "require('./package.json').name")"
VERSION="$(node -p "require('./package.json').version")"
APP="dist/mac-universal/Pumpium.app"
DMG="dist/${NAME}-${VERSION}-universal.dmg"
VOLNAME="Pumpium"

echo "==> Building ${VOLNAME} ${VERSION} (universal: Apple Silicon + Intel)"

# --- Network: Electron mirror + proxy handling -------------------------------
export ELECTRON_MIRROR="${ELECTRON_MIRROR:-https://npmmirror.com/mirrors/electron/}"
PROXY="${HTTPS_PROXY:-${HTTP_PROXY:-}}"
if [ -n "$PROXY" ]; then
  if curl -fsS --connect-timeout 5 --proxy "$PROXY" -o /dev/null https://npmmirror.com 2>/dev/null; then
    echo "==> Using configured proxy: $PROXY"
  else
    echo "==> Proxy '$PROXY' is unreachable — building with a direct connection."
    unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy
  fi
fi

# --- Dependencies ------------------------------------------------------------
[ -d node_modules ] || { echo "==> Installing dependencies"; npm install; }

# --- Build the universal .app via electron-builder ---------------------------
echo "==> Running electron-builder (downloads Electron on first run)"
npm run build:mac
[ -d "$APP" ] || { echo "✗ Expected app not found at $APP" >&2; exit 1; }

# --- Ad-hoc sign so it launches on Apple Silicon -----------------------------
echo "==> Ad-hoc signing $APP"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"
echo "==> Signature OK (ad-hoc, no Developer ID needed)"

# --- Repackage the signed app into a fresh DMG -------------------------------
echo "==> Building DMG: $DMG"
rm -f "$DMG" "${DMG}.blockmap" \
      "dist/${NAME}-${VERSION}-universal-mac.zip" "dist/${NAME}-${VERSION}-universal-mac.zip.blockmap"

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
ditto "$APP" "$STAGE/${VOLNAME}.app"          # ditto preserves the code signature
ln -s /Applications "$STAGE/Applications"     # drag-to-install target
hdiutil create -volname "$VOLNAME" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null

# --- Verify the delivered DMG (best effort) ----------------------------------
MNT="$(mktemp -d)"
if hdiutil attach "$DMG" -nobrowse -mountpoint "$MNT" -quiet 2>/dev/null; then
  if codesign --verify --deep --strict "$MNT/${VOLNAME}.app" 2>/dev/null; then
    echo "==> Verified the signed app inside the DMG"
  else
    echo "⚠  Could not verify the app inside the DMG (it may still be fine)." >&2
  fi
  hdiutil detach "$MNT" -quiet || true
fi
rm -rf "$MNT"

echo ""
echo "✅ Done: $DMG ($(du -h "$DMG" | cut -f1))"
echo "   Open it, drag ${VOLNAME} into Applications, then launch."
echo "   Built locally → no quarantine → no Gatekeeper prompt."
