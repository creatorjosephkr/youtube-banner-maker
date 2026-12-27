# 아트마루(ArtMaru) Windows 빌드 및 코드 서명 스크립트 (PowerShell)
# SmartScreen 차단 방지를 위해 환경변수(SIGN_THUMBPRINT 또는 Azure Trusted Signing 설정)로 서명합니다.

param(
    [string]$Version = "1.0.0"
)

$ErrorActionPreference = "Stop"

Write-Host "==> 1. Frontend dependencies & build..."
npm ci --no-audit --no-fund
npm run build

Write-Host "==> 2. Copy embedded fonts into src-tauri resources..."
New-Item -ItemType Directory -Force -Path "src-tauri\resources\Fonts" | Out-Null
Copy-Item -Force "Fonts\*.ttf" "src-tauri\resources\Fonts\" -ErrorAction SilentlyContinue
Copy-Item -Force "Fonts\*.otf" "src-tauri\resources\Fonts\" -ErrorAction SilentlyContinue
Copy-Item -Force "Fonts\fonts.md" "src-tauri\resources\Fonts\" -ErrorAction SilentlyContinue

Write-Host "==> 3. Tauri Windows installer build (NSIS / MSI)..."
npx tauri build --target x86_64-pc-windows-msvc

# Optional Authenticode signing to prevent SmartScreen warnings
$exePaths = Get-ChildItem -Path "src-tauri\target\x86_64-pc-windows-msvc\release\bundle" -Recurse -Include *.exe,*.msi -ErrorAction SilentlyContinue
if ($env:SIGN_THUMBPRINT) {
    Write-Host "==> 4. Signing installers with certificate thumbprint..."
    foreach ($file in $exePaths) {
        signtool sign /sha1 $env:SIGN_THUMBPRINT /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 $file.FullName
    }
} elseif ($env:AZURE_SIGN_METADATA_JSON) {
    Write-Host "==> 4. Signing installers with Azure Trusted Signing..."
    foreach ($file in $exePaths) {
        signtool sign /v /fd SHA256 /tr http://timestamp.acs.microsoft.com /td SHA256 /dlib $env:AZURE_SIGN_DLIB /dmdf $env:AZURE_SIGN_METADATA_JSON $file.FullName
    }
} else {
    Write-Warning "SIGN_THUMBPRINT 또는 AZURE_SIGN_METADATA_JSON 미설정: 무서명 빌드는 Windows SmartScreen 경고가 표시됩니다."
}

Write-Host "==> Done! Output in src-tauri\target\x86_64-pc-windows-msvc\release\bundle"
