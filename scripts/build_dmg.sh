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

sign_and_notarize_dmg() {
    local DMG_PATH="$1"
    local SIGN_ID="${CODESIGN_IDENTITY:-}"
    if [ -z "${SIGN_ID}" ]; then
        SIGN_ID="$(security find-identity -v -p codesigning 2>/dev/null | awk -F'"' '/Developer ID Application/{print $2; exit}' || true)"
    fi

    if [ -z "${SIGN_ID}" ]; then
        echo "Warning: No 'Developer ID Application' cert found. Skipping DMG signing & notarization."
        return 0
    fi

    echo "==> Signing DMG: ${DMG_PATH}"
    codesign --force --timestamp --sign "${SIGN_ID}" "${DMG_PATH}"

    if [ "${SKIP_NOTARIZE:-0}" = "1" ]; then
        echo "==> SKIP_NOTARIZE=1 set. Skipping notarization."
        return 0
    fi

    local NOTARY_ARGS=()
    local PROFILE="${NOTARY_PROFILE:-MacDamNotary}"
    if [ -n "${NOTARY_PROFILE:-}" ]; then
        NOTARY_ARGS=(--keychain-profile "${NOTARY_PROFILE}")
    elif [ -n "${APPLE_ID:-}" ] && [ -n "${APPLE_TEAM_ID:-}" ] && [ -n "${APPLE_PASSWORD:-}" ]; then
        NOTARY_ARGS=(--apple-id "${APPLE_ID}" --team-id "${APPLE_TEAM_ID}" --password "${APPLE_PASSWORD}")
    elif [ -n "${APPLE_API_KEY:-}" ] && [ -n "${APPLE_API_KEY_ID:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ]; then
        NOTARY_ARGS=(--key "${APPLE_API_KEY}" --key-id "${APPLE_API_KEY_ID}" --issuer "${APPLE_API_ISSUER}")
    else
        NOTARY_ARGS=(--keychain-profile "${PROFILE}")
    fi

    echo "==> Notarizing DMG: ${DMG_PATH}"
    xcrun notarytool submit "${DMG_PATH}" "${NOTARY_ARGS[@]}" --wait

    echo "==> Stapling notarization ticket: ${DMG_PATH}"
    xcrun stapler staple "${DMG_PATH}"
    xcrun stapler validate "${DMG_PATH}"
    spctl -a -vvv -t open --context context:primary-signature "${DMG_PATH}"
}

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

    sign_and_notarize_dmg "${DMG_PATH}"

    echo "Created: ${DMG_PATH}"
}

build_dmg "arm64" "ARM"
build_dmg "x86_64" "intel"
