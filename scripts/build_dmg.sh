#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-1.0.0}"
BUILD_DIR="build"

build_dmg() {
    local ARCH="$1"
    local LABEL="$2"
    ./scripts/bundle_app.sh "${ARCH}"
    local DMG_PATH="${BUILD_DIR}/ArtMaru-${VERSION}-macOS-${LABEL}.dmg"
    rm -f "${DMG_PATH}"
    local STAGE="${BUILD_DIR}/dmg_stage_${ARCH}"
    rm -rf "${STAGE}"
    mkdir -p "${STAGE}"
    cp -R "${BUILD_DIR}/ArtMaru.app" "${STAGE}/"
    ln -s /Applications "${STAGE}/Applications"
    hdiutil create -volname "아트마루 (ArtMaru)" -srcfolder "${STAGE}" -ov -format UDZO "${DMG_PATH}"
    rm -rf "${STAGE}"
    echo "Created: ${DMG_PATH}"
}

build_dmg "arm64" "ARM"
build_dmg "x86_64" "intel"
