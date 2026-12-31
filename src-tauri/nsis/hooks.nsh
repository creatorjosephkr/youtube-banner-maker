; Preserve exact aspect ratio of NSIS sidebar and header bitmaps across all Windows DPI & Korean font scalings
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_UNBITMAP_STRETCH AspectFitHeight

; Disable Tauri's Finish-page desktop shortcut checkbox so it never creates a
; duplicate English "ArtMaru.lnk" shortcut AFTER NSIS_HOOK_POSTINSTALL runs.
!macro NSIS_HOOK_PREFINISHPAGE
  !undef MUI_FINISHPAGE_SHOWREADME
  !undef MUI_FINISHPAGE_SHOWREADME_TEXT
  !undef MUI_FINISHPAGE_SHOWREADME_FUNCTION
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Detect Windows UI language: primary language ID 0x12 (18) = Korean
  StrCpy $R1 "ArtMaru"
  System::Call 'kernel32::GetUserDefaultUILanguage() i .r0'
  IntOp $0 $0 & 0x03FF
  ${If} $0 == 18
    StrCpy $R1 "아트마루"
  ${EndIf}

  ; Also treat installer Korean language selection (1042) as Korean
  ${If} $LANGUAGE == 1042
    StrCpy $R1 "아트마루"
  ${EndIf}

  ; Display installed app name in Korean in Windows Settings / Control Panel
  WriteRegStr SHCTX "${UNINSTKEY}" "DisplayName" "아트마루"

  ; Remove both English and Korean shortcuts across all users and current user
  ; so only a single shortcut matching the system language remains
  SetShellVarContext all
  Delete "$DESKTOP\${PRODUCTNAME}.lnk"
  Delete "$DESKTOP\ArtMaru.lnk"
  Delete "$DESKTOP\아트마루.lnk"
  Delete "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  Delete "$SMPROGRAMS\ArtMaru.lnk"
  Delete "$SMPROGRAMS\아트마루.lnk"

  SetShellVarContext current
  Delete "$DESKTOP\${PRODUCTNAME}.lnk"
  Delete "$DESKTOP\ArtMaru.lnk"
  Delete "$DESKTOP\아트마루.lnk"
  Delete "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  Delete "$SMPROGRAMS\ArtMaru.lnk"
  Delete "$SMPROGRAMS\아트마루.lnk"

  ; Create only the single localized shortcut matching the system language
  CreateShortcut "$DESKTOP\$R1.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "$DESKTOP\$R1.lnk"

  CreateShortcut "$SMPROGRAMS\$R1.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "$SMPROGRAMS\$R1.lnk"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove both Korean and English desktop & Start Menu shortcuts on uninstall
  SetShellVarContext current
  Delete "$DESKTOP\아트마루.lnk"
  Delete "$DESKTOP\ArtMaru.lnk"
  Delete "$SMPROGRAMS\아트마루.lnk"
  Delete "$SMPROGRAMS\ArtMaru.lnk"

  SetShellVarContext all
  Delete "$DESKTOP\아트마루.lnk"
  Delete "$DESKTOP\ArtMaru.lnk"
  Delete "$SMPROGRAMS\아트마루.lnk"
  Delete "$SMPROGRAMS\ArtMaru.lnk"
!macroend
