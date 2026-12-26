; Installer für die Windows-Fassung. Wird von tools/windows.mjs mit makensis übersetzt (Werte wie AUS, QUELLE und VERSION kommen von dort).
; Installiert nur für den angemeldeten Benutzer, deshalb ohne Administratorrechte.
Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "LogicLib.nsh"

!define NAME "NO WAY OUT"
!define PROGRAMM "NO WAY OUT.exe"
!define SCHLUESSEL "Software\Microsoft\Windows\CurrentVersion\Uninstall\NoWayOut"

Name "${NAME}"
OutFile "${AUS}"
InstallDir "$LOCALAPPDATA\Programs\NO WAY OUT"
InstallDirRegKey HKCU "${SCHLUESSEL}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
ManifestDPIAware true
BrandingText "${NAME} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1031 "ProductName" "${NAME}"
VIAddVersionKey /LANG=1031 "FileDescription" "${NAME} – Installation"
VIAddVersionKey /LANG=1031 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "Lizenzen der verwendeten Teile: siehe LIZENZEN im Programmordner"

!define MUI_ICON "${BAU}/symbol.ico"
!define MUI_UNICON "${BAU}/symbol.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${BAU}/seite.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${BAU}/seite.bmp"
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Möchtest du die Installation wirklich abbrechen?"
!define MUI_WELCOMEPAGE_TITLE "NO WAY OUT"
!define MUI_WELCOMEPAGE_TEXT "Das Spiel wird jetzt auf diesem PC installiert. Du brauchst dafür keine Administratorrechte und später kein Internet.$\r$\n$\r$\nGespielt wird mit Maus und Tastatur oder mit dem Xbox-Controller.$\r$\n$\r$\nKlicke auf „Weiter“."
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_HEADER_TEXT "Speicherort"
!define MUI_PAGE_HEADER_SUBTEXT "Hier wird NO WAY OUT installiert."
!define MUI_DIRECTORYPAGE_TEXT_TOP "Der vorgeschlagene Ordner passt fast immer. Möchtest du einen anderen, klicke auf „Durchsuchen“.$\r$\n$\r$\nMit „Installieren“ geht es los."
!define MUI_DIRECTORYPAGE_TEXT_DESTINATION "Ordner"
!insertmacro MUI_PAGE_DIRECTORY
!define MUI_PAGE_HEADER_TEXT "Wird installiert …"
!define MUI_PAGE_HEADER_SUBTEXT "Das dauert etwa eine Minute."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Installation abgeschlossen"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "NO WAY OUT ist bereit."
!define MUI_INSTFILESPAGE_ABORTHEADER_TEXT "Installation abgebrochen"
!define MUI_INSTFILESPAGE_ABORTHEADER_SUBTEXT "NO WAY OUT wurde nicht vollständig installiert."
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Fertig installiert"
!define MUI_FINISHPAGE_TEXT "Du findest NO WAY OUT ab jetzt auf dem Desktop und im Startmenü.$\r$\n$\r$\nF11 wechselt zwischen Vollbild und Fenster. Kopfhörer sind empfohlen."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${PROGRAMM}"
!define MUI_FINISHPAGE_RUN_TEXT "NO WAY OUT jetzt starten"
!insertmacro MUI_PAGE_FINISH
!define MUI_PAGE_HEADER_TEXT "NO WAY OUT entfernen"
!define MUI_PAGE_HEADER_SUBTEXT "Das Spiel wird von diesem PC gelöscht."
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Mit „Deinstallieren“ entfernst du das Spiel. Danach fragt dich das Programm, ob auch deine Spielstände gelöscht werden sollen."
!define MUI_UNCONFIRMPAGE_TEXT_LOCATION "Ordner"
!insertmacro MUI_UNPAGE_CONFIRM
!define MUI_PAGE_HEADER_TEXT "Wird entfernt …"
!define MUI_PAGE_HEADER_SUBTEXT "Einen Moment bitte."
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Entfernt"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "NO WAY OUT wurde von diesem PC entfernt."
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

; Läuft das Spiel noch, ist die Programmdatei gesperrt
!macro SpielGeschlossen
  ${DoWhile} ${FileExists} "$INSTDIR\${PROGRAMM}"
    ClearErrors
    FileOpen $0 "$INSTDIR\${PROGRAMM}" a
    ${IfNot} ${Errors}
      FileClose $0
      ${Break}
    ${EndIf}
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "NO WAY OUT läuft noch. Bitte schließe das Spiel und klicke dann auf „Wiederholen“." /SD IDCANCEL IDRETRY +2
    Abort
  ${Loop}
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "NO WAY OUT braucht Windows 10 oder 11 in der 64-Bit-Ausführung." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section "Spiel"
  !insertmacro SpielGeschlossen
  ; Programmteile einer älteren Fassung zuerst entfernen (nur Dateien, die dieser Installer selbst angelegt hat)
  !include "${BAU}/entfernen.nsh"
  SetOutPath "$INSTDIR"
  File /r "${QUELLE}/*"
  WriteUninstaller "$INSTDIR\Deinstallieren.exe"
  CreateShortCut "$SMPROGRAMS\NO WAY OUT.lnk" "$INSTDIR\${PROGRAMM}" "" "$INSTDIR\${PROGRAMM}" 0
  CreateShortCut "$DESKTOP\NO WAY OUT.lnk" "$INSTDIR\${PROGRAMM}" "" "$INSTDIR\${PROGRAMM}" 0
  WriteRegStr HKCU "${SCHLUESSEL}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${SCHLUESSEL}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${SCHLUESSEL}" "DisplayIcon" "$INSTDIR\${PROGRAMM},0"
  WriteRegStr HKCU "${SCHLUESSEL}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${SCHLUESSEL}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
  WriteRegStr HKCU "${SCHLUESSEL}" "QuietUninstallString" '"$INSTDIR\Deinstallieren.exe" /S'
  WriteRegDWORD HKCU "${SCHLUESSEL}" "EstimatedSize" ${GROESSE}
  WriteRegDWORD HKCU "${SCHLUESSEL}" "NoModify" 1
  WriteRegDWORD HKCU "${SCHLUESSEL}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro SpielGeschlossen
  ; Nur die eigenen Dateien löschen. Hat jemand den Ordner auch für anderes benutzt, bleibt das liegen.
  !include "${BAU}/entfernen.nsh"
  Delete "$INSTDIR\Deinstallieren.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\NO WAY OUT.lnk"
  Delete "$DESKTOP\NO WAY OUT.lnk"
  DeleteRegKey HKCU "${SCHLUESSEL}"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Sollen auch deine Spielstände und Einstellungen gelöscht werden?" /SD IDNO IDNO behalten
  RMDir /r "$APPDATA\NO WAY OUT"
  behalten:
SectionEnd
