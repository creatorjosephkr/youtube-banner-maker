#!/usr/bin/env bash
set -euo pipefail

# 아트마루(ArtMaru) macOS 앱 번들링 & 고정 코드 서명 스크립트
# 사용법:
#   ./scripts/bundle_app.sh            (현재 아키텍처 빌드)
#   ./scripts/bundle_app.sh arm64      (Apple Silicon 지정)
#   ./scripts/bundle_app.sh x86_64     (Intel Mac 지정)

ARCH="${1:-$(uname -m)}"
APP_BIN="artmaru"
BUNDLE_NAME="ArtMaru"
DISPLAY_NAME="아트마루"
APP_ID="com.artmaru.app"
BUILD_DIR="build"
APP_BUNDLE="${BUILD_DIR}/${BUNDLE_NAME}.app"
CONTENTS="${APP_BUNDLE}/Contents"
MACOS="${CONTENTS}/MacOS"
RESOURCES="${CONTENTS}/Resources"

if [ "${ARCH}" = "arm64" ]; then
    RUST_TARGET="aarch64-apple-darwin"
elif [ "${ARCH}" = "x86_64" ]; then
    RUST_TARGET="x86_64-apple-darwin"
else
    echo "Unsupported architecture: ${ARCH}" >&2
    exit 1
fi

echo "==> 1. Building frontend (dist/)..."
npm run build

echo "==> 2. Building macOS Apple Vision helper (${ARCH})..."
if [ -d "native/vision-helper" ] && command -v swift >/dev/null 2>&1; then
    (cd native/vision-helper && swift build -c release --arch "${ARCH}")
    VISION_BIN="native/vision-helper/.build/release/vision-helper"
else
    VISION_BIN=""
fi

echo "==> 3. Building Tauri binary (${RUST_TARGET})..."
npx tauri build --target "${RUST_TARGET}" --no-bundle
TAURI_BIN="src-tauri/target/${RUST_TARGET}/release/${APP_BIN}"
if [ ! -f "${TAURI_BIN}" ]; then
    TAURI_BIN="src-tauri/target/release/${APP_BIN}"
fi

echo "==> 4. Assembling ${APP_BUNDLE}..."
rm -rf "${APP_BUNDLE}"
mkdir -p "${MACOS}" "${RESOURCES}"
cp -f "${TAURI_BIN}" "${MACOS}/${APP_BIN}"
chmod +x "${MACOS}/${APP_BIN}"

# Bundle Apple Vision helper
if [ -n "${VISION_BIN}" ] && [ -f "${VISION_BIN}" ]; then
    cp -f "${VISION_BIN}" "${RESOURCES}/vision-helper"
    chmod +x "${RESOURCES}/vision-helper"
fi

# Bundle AppIcon & ProjectIcon (with 'proj' badge)
[ -f "assets/AppIcon.icns" ] && cp -f "assets/AppIcon.icns" "${RESOURCES}/AppIcon.icns"
[ -f "assets/ProjectIcon.icns" ] && cp -f "assets/ProjectIcon.icns" "${RESOURCES}/ProjectIcon.icns"

# Bundle embedded Fonts (skip zip archives and duplicate subfolders)
if [ -d "Fonts" ]; then
    mkdir -p "${RESOURCES}/Fonts"
    cp -f Fonts/*.ttf "${RESOURCES}/Fonts/" 2>/dev/null || true
    cp -f Fonts/*.otf "${RESOURCES}/Fonts/" 2>/dev/null || true
    cp -f Fonts/fonts.md "${RESOURCES}/Fonts/" 2>/dev/null || true
fi

# Localized display name & OS dialog localization bundles (.lproj)
for LANG in ko en ja zh-Hans zh-Hant es fr de; do
    mkdir -p "${RESOURCES}/${LANG}.lproj"
    if [ "${LANG}" = "ko" ]; then
        LOC_NAME="${DISPLAY_NAME}"
    else
        LOC_NAME="${BUNDLE_NAME}"
    fi
    cat > "${RESOURCES}/${LANG}.lproj/InfoPlist.strings" << LOCEOF
"CFBundleDisplayName" = "${LOC_NAME}";
"CFBundleName" = "${LOC_NAME}";
LOCEOF
    plutil -convert binary1 "${RESOURCES}/${LANG}.lproj/InfoPlist.strings"
done

cat > "${CONTENTS}/Info.plist" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>en</string>
    <key>CFBundleAllowMixedLocalizations</key>
    <true/>
    <key>CFBundleLocalizations</key>
    <array>
        <string>ko</string>
        <string>en</string>
        <string>ja</string>
        <string>zh-Hans</string>
        <string>zh-Hant</string>
        <string>es</string>
        <string>fr</string>
        <string>de</string>
    </array>
    <key>CFBundleExecutable</key>
    <string>${APP_BIN}</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>CFBundleIdentifier</key>
    <string>${APP_ID}</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleDisplayName</key>
    <string>${BUNDLE_NAME}</string>
    <key>CFBundleName</key>
    <string>${BUNDLE_NAME}</string>
    <key>LSHasLocalizedDisplayName</key>
    <true/>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>1.0.0</string>
    <key>CFBundleVersion</key>
    <string>1</string>
    <key>LSMinimumSystemVersion</key>
    <string>12.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
    <key>CFBundleDocumentTypes</key>
    <array>
        <dict>
            <key>CFBundleTypeName</key>
            <string>ArtMaru Project</string>
            <key>CFBundleTypeExtensions</key>
            <array>
                <string>artmaru</string>
            </array>
            <key>CFBundleTypeIconFile</key>
            <string>ProjectIcon.icns</string>
            <key>CFBundleTypeRole</key>
            <string>Editor</string>
            <key>LSHandlerRank</key>
            <string>Owner</string>
            <key>LSItemContentTypes</key>
            <array>
                <string>com.artmaru.project</string>
            </array>
        </dict>
    </array>
    <key>UTExportedTypeDeclarations</key>
    <array>
        <dict>
            <key>UTTypeIdentifier</key>
            <string>com.artmaru.project</string>
            <key>UTTypeDescription</key>
            <string>아트마루 프로젝트 파일</string>
            <key>UTTypeIconFile</key>
            <string>ProjectIcon.icns</string>
            <key>UTTypeConformsTo</key>
            <array>
                <string>public.data</string>
            </array>
            <key>UTTypeTagSpecification</key>
            <dict>
                <key>public.filename-extension</key>
                <array>
                    <string>artmaru</string>
                </array>
            </dict>
        </dict>
    </array>
</dict>
</plist>
EOF

echo "==> 5. Code signing..."
xattr -cr "${APP_BUNDLE}" 2>/dev/null || true

# Priority: 1) Explicit CODESIGN_IDENTITY env  2) Xcode Apple Development cert  3) Local self-signed cert  4) ad-hoc
SIGN_ID="${CODESIGN_IDENTITY:-}"
if [ -z "${SIGN_ID}" ]; then
    SIGN_ID="$(security find-identity -v -p codesigning 2>/dev/null | awk -F'"' '/Apple Development|Developer ID Application/{print $2; exit}' || true)"
fi
if [ -z "${SIGN_ID}" ]; then
    if security find-certificate -c "ArtMaru Local Dev" "${HOME}/Library/Keychains/login.keychain-db" >/dev/null 2>&1; then
        SIGN_ID="ArtMaru Local Dev"
    fi
fi

if [ -n "${SIGN_ID}" ]; then
    if [ -f "${RESOURCES}/vision-helper" ]; then
        codesign --force --options runtime --timestamp --sign "${SIGN_ID}" "${RESOURCES}/vision-helper" 2>/dev/null || \
        codesign --force --sign "${SIGN_ID}" "${RESOURCES}/vision-helper"
    fi
    codesign --force --deep --options runtime --timestamp --sign "${SIGN_ID}" --identifier "${APP_ID}" "${APP_BUNDLE}" 2>/dev/null || \
    codesign --force --deep --sign "${SIGN_ID}" --identifier "${APP_ID}" "${APP_BUNDLE}"
    echo "Signed with identity: ${SIGN_ID}"
else
    codesign --force --deep --sign - --identifier "${APP_ID}" "${APP_BUNDLE}"
    echo "Warning: No signing cert found. Run ./scripts/setup_dev_cert.sh once for persistent signing."
fi

# Refresh LaunchServices & icon cache so .artmaru ProjectIcon shows immediately
LSREG="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [ -x "${LSREG}" ]; then
    "${LSREG}" -f "$(pwd)/${APP_BUNDLE}" >/dev/null 2>&1 || true
    "${LSREG}" -gc >/dev/null 2>&1 || true
fi
USER_CACHE_DIR="$(getconf DARWIN_USER_CACHE_DIR 2>/dev/null || true)"
if [ -n "${USER_CACHE_DIR}" ] && [ -d "${USER_CACHE_DIR}com.apple.iconservices" ]; then
    rm -rf "${USER_CACHE_DIR}com.apple.iconservices/"* 2>/dev/null || true
    killall iconservicesagent >/dev/null 2>&1 || true
fi
qlmanage -r cache >/dev/null 2>&1 || true

echo "==> Done: ${APP_BUNDLE}"
