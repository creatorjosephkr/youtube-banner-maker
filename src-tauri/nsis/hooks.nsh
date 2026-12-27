; Preserve exact aspect ratio of NSIS sidebar and header bitmaps across all Windows DPI & Korean font scalings
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_UNBITMAP_STRETCH AspectFitHeight

!macro NSIS_HOOK_POSTINSTALL
  ; Replace English desktop shortcut with a single Korean desktop shortcut ("아트마루")
  IfFileExists "$DESKTOP\${PRODUCTNAME}.lnk" 0 +2
    Delete "$DESKTOP\${PRODUCTNAME}.lnk"
  IfFileExists "$DESKTOP\ArtMaru.lnk" 0 +2
    Delete "$DESKTOP\ArtMaru.lnk"
  IfFileExists "$DESKTOP\아트마루.lnk" 0 +2
    Delete "$DESKTOP\아트마루.lnk"
  CreateShortcut "$DESKTOP\아트마루.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "$DESKTOP\아트마루.lnk"

  ; Replace English Start Menu shortcut with Korean Start Menu shortcut ("아트마루")
  IfFileExists "$SMPROGRAMS\${PRODUCTNAME}.lnk" 0 +2
    Delete "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  IfFileExists "$SMPROGRAMS\ArtMaru.lnk" 0 +2
    Delete "$SMPROGRAMS\ArtMaru.lnk"
  IfFileExists "$SMPROGRAMS\아트마루.lnk" 0 +2
    Delete "$SMPROGRAMS\아트마루.lnk"
  CreateShortcut "$SMPROGRAMS\아트마루.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "$SMPROGRAMS\아트마루.lnk"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove Korean desktop & Start Menu shortcuts on uninstall
  IfFileExists "$DESKTOP\아트마루.lnk" 0 +2
    Delete "$DESKTOP\아트마루.lnk"
  IfFileExists "$SMPROGRAMS\아트마루.lnk" 0 +2
    Delete "$SMPROGRAMS\아트마루.lnk"
!macroend
