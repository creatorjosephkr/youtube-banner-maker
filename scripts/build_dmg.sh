#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-1.0.0}"
BUILD_DIR="build"
VOL_NAME="아트마루 ${VERSION}"
BG_TIFF="assets/installer/dmg-bg.tiff"

# Ensure rustup toolchain is prioritized for cross-arch macOS builds (arm64 + x86_64)
if command -v rustup >/dev/null 2>&1; then
    RUSTUP_BIN="$(dirname "$(rustup which rustc 2>/dev/null || true)")"
    if [ -n "${RUSTUP_BIN}" ] && [ -d "${RUSTUP_BIN}" ]; then
        export PATH="${RUSTUP_BIN}:${PATH}"
    fi
fi

# Generate installer artwork if missing
if [ ! -f "${BG_TIFF}" ] && command -v python3 >/dev/null 2>&1; then
    python3 scripts/generate_installer_assets.py
fi

build_dmg() {
    local ARCH="$1"
    local LABEL="$2"
    ./scripts/bundle_app.sh "${ARCH}"

    local DMG_PATH="${BUILD_DIR}/ArtMaru-${VERSION}-macOS-${LABEL}.dmg"
    rm -f "${DMG_PATH}"

    dmgbuild \
        -s scripts/dmg_settings.py \
        -D app="${BUILD_DIR}/ArtMaru.app" \
        "${VOL_NAME}" \
        "${DMG_PATH}"

    echo "Created: ${DMG_PATH}"
}

build_dmg "arm64" "ARM"
build_dmg "x86_64" "intel"
