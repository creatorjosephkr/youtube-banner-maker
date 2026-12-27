#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-1.0.0}"
BUILD_DIR="build"
VOL_NAME="ArtMaru ${VERSION}"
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
    local RW_DMG="${BUILD_DIR}/ArtMaru-${VERSION}-macOS-${LABEL}-rw.dmg"
    local STAGE="${BUILD_DIR}/dmg_stage_${ARCH}"

    rm -f "${DMG_PATH}" "${RW_DMG}"
    rm -rf "${STAGE}"
    mkdir -p "${STAGE}/.background"

    cp -R "${BUILD_DIR}/ArtMaru.app" "${STAGE}/"
    ln -s /Applications "${STAGE}/Applications"

    if [ -f "${BG_TIFF}" ]; then
        cp -f "${BG_TIFF}" "${STAGE}/.background/dmg-bg.tiff"
    fi
    if [ -f "assets/AppIcon.icns" ]; then
        cp -f "assets/AppIcon.icns" "${STAGE}/.VolumeIcon.icns"
    fi

    # Create temporary read-write DMG with extra headroom for .DS_Store
    hdiutil create -volname "${VOL_NAME}" -srcfolder "${STAGE}" -ov -format UDRW -fs HFS+ "${RW_DMG}"
    rm -rf "${STAGE}"

    # Attach read-write DMG
    local ATTACH_OUT
    ATTACH_OUT="$(hdiutil attach -readwrite -noverify -noautoopen "${RW_DMG}")"
    local DEVICE
    DEVICE="$(echo "${ATTACH_OUT}" | awk '/^\/dev\// {print $1; exit}')"
    local MOUNT_DIR="/Volumes/${VOL_NAME}"

    # Mark custom volume icon if SetFile is available
    if [ -f "${MOUNT_DIR}/.VolumeIcon.icns" ] && command -v SetFile >/dev/null 2>&1; then
        SetFile -a C "${MOUNT_DIR}" || true
        SetFile -a V "${MOUNT_DIR}/.VolumeIcon.icns" || true
    fi

    # Configure Finder window layout (660x420) and icon positions via AppleScript
    if [ -f "${MOUNT_DIR}/.background/dmg-bg.tiff" ]; then
        osascript <<EOF || true
tell application "Finder"
    tell disk "${VOL_NAME}"
        open
        set current view of container window to icon view
        set toolbar visible of container window to false
        set statusbar visible of container window to false
        set the bounds of container window to {140, 140, 800, 560}
        set theViewOptions to the icon view options of container window
        set arrangement of theViewOptions to not arranged
        set icon size of theViewOptions to 112
        set text size of theViewOptions to 13
        set background picture of theViewOptions to file ".background:dmg-bg.tiff"
        set position of item "ArtMaru.app" of container window to {185, 222}
        set position of item "Applications" of container window to {475, 222}
        update without registering applications
        delay 2
        close
    end tell
end tell
EOF
    fi

    sync
    sleep 1
    hdiutil detach "${DEVICE}" -quiet || hdiutil detach "${DEVICE}" -force
    hdiutil convert "${RW_DMG}" -format UDZO -imagekey zlib-level=9 -ov -o "${DMG_PATH}"
    rm -f "${RW_DMG}"
    echo "Created: ${DMG_PATH}"
}

build_dmg "arm64" "ARM"
build_dmg "x86_64" "intel"
