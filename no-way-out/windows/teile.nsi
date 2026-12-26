; Kleines Setup für die geteilte Fassung (Google Drive nimmt über die Verbindung nur Dateien bis etwa 7 MB an).
; Prüft die Teile aus dem Ordner „Daten“, setzt sie zum eigentlichen Installer zusammen und startet ihn. Gebaut von tools/teile.mjs.
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"

Name "NO WAY OUT"
Caption "NO WAY OUT"
OutFile "${AUS}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ManifestDPIAware true
AutoCloseWindow true
ShowInstDetails nevershow
BrandingText "NO WAY OUT ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1031 "ProductName" "NO WAY OUT"
VIAddVersionKey /LANG=1031 "FileDescription" "NO WAY OUT – Installation"
VIAddVersionKey /LANG=1031 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1031 "LegalCopyright" "Lizenzen der verwendeten Teile: siehe LIZENZEN im Programmordner"

!define MUI_ICON "${BAU}/symbol.ico"
!define MUI_PAGE_HEADER_TEXT "Einen Moment bitte"
!define MUI_PAGE_HEADER_SUBTEXT "Die Installation wird vorbereitet."
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "German"

!define BLOCK 1048576
!define PBM_SETPOS_ 0x0402
!define HOLEN "$\r$\n$\r$\n1. Lade in Google Drive den ganzen Ordner herunter, nicht nur das Setup.$\r$\n2. Klicke die ZIP-Datei mit der rechten Maustaste an und wähle „Alle extrahieren“.$\r$\n3. Öffne den neuen Ordner und starte dort „NO-WAY-OUT-Setup“."
Var QUELLE
Var MELDUNG

Function .onInit
  StrCpy $QUELLE "$EXEDIR\Daten"
  ${IfNot} ${FileExists} "$QUELLE\Teil-01.bin"
    StrCpy $QUELLE "$EXEDIR"          ; einzeln heruntergeladen: Die Teile liegen dann neben dem Setup
  ${EndIf}
  ${For} $0 1 ${TEILE}
    IntFmt $1 "%02d" $0
    ${IfNot} ${FileExists} "$QUELLE\Teil-$1.bin"
      MessageBox MB_OK|MB_ICONEXCLAMATION "Es fehlen noch Dateien für die Installation.${HOLEN}" /SD IDOK
      SetErrorLevel 3
      Quit
    ${EndIf}
  ${Next}
FunctionEnd

; Alles läuft in Funktionen, sonst setzt NSIS den Balken nach jedem Befehl selbst. Ergebnis: MELDUNG leer = alles in Ordnung
Function Zusammensetzen
  StrCpy $MELDUNG ""
  FindWindow $R1 "#32770" "" $HWNDPARENT
  GetDlgItem $R1 $R1 1004
  System::Alloc ${BLOCK}
  Pop $8
  StrCpy $4 0
  StrCpy $R0 0
  System::Call 'kernel32::CreateFileW(w "$PLUGINSDIR\NO-WAY-OUT-Installation.exe", i 0x40000000, i 0, p 0, i 2, i 0x80, p 0) p .r9'
  ${For} $0 1 ${TEILE}
    IntFmt $1 "%02d" $0
    DetailPrint "Teil $0 von ${TEILE}"
    System::Call 'kernel32::CreateFileW(w "$QUELLE\Teil-$1.bin", i 0x80000000, i 1, p 0, i 3, i 0x08000000, p 0) p .r7'
    ${Do}
      System::Call 'kernel32::ReadFile(p r7, p r8, i ${BLOCK}, *i .r5, p 0) i .r6'
      ${If} $6 = 0
        StrCpy $MELDUNG "Teil $0 lässt sich nicht lesen. Lade den Ordner bitte noch einmal herunter.${HOLEN}"
        ${ExitDo}
      ${EndIf}
      ${If} $5 = 0
        ${ExitDo}
      ${EndIf}
      System::Call 'ntdll::RtlComputeCrc32(i r4, p r8, i r5) i .r4'
      System::Call 'kernel32::WriteFile(p r9, p r8, i r5, *i .r3, p 0) i .r6'
      ${If} $6 = 0
      ${OrIf} $3 <> $5
        StrCpy $MELDUNG "Auf dem PC ist nicht genug Speicherplatz frei. Das Spiel braucht etwa 500 MB."
        ${ExitDo}
      ${EndIf}
      IntOp $R0 $R0 + $5
      IntOp $R2 $R0 / 1024
      IntOp $R2 $R2 * 30
      IntOp $R2 $R2 / ${KILO}
      IntOp $R2 $R2 * 1000
      SendMessage $R1 ${PBM_SETPOS_} $R2 0
    ${Loop}
    System::Call 'kernel32::CloseHandle(p r7)'
    ${If} $MELDUNG != ""
      ${ExitFor}
    ${EndIf}
  ${Next}
  System::Call 'kernel32::CloseHandle(p r9)'
  System::Free $8
  ${If} $MELDUNG == ""
    ${If} $R0 <> ${BYTES}
    ${OrIf} $4 <> ${PRUEFSUMME}
      StrCpy $MELDUNG "Beim Herunterladen ist etwas beschädigt worden. Lade den Ordner bitte noch einmal herunter.${HOLEN}"
    ${EndIf}
  ${EndIf}
FunctionEnd

Function Ablauf
  Call Zusammensetzen
  ${If} $MELDUNG != ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "$MELDUNG" /SD IDOK
    SetErrorLevel 4
    Quit
  ${EndIf}
  DetailPrint "Installation startet …"
  ${If} ${Silent}
    ExecWait '"$PLUGINSDIR\NO-WAY-OUT-Installation.exe" /S' $0
  ${Else}
    ; Erst starten, dann das eigene Fenster ausblenden: So bleibt der Installer im Vordergrund
    System::Call '*(i 68, p 0, p 0, p 0, i 0, i 0, i 0, i 0, i 0, i 0, i 0, i 0, &i2 0, &i2 0, p 0, p 0, p 0, p 0) p .r1'
    System::Call '*(p 0, p 0, i 0, i 0) p .r2'
    System::Call 'kernel32::CreateProcessW(p 0, w `"$PLUGINSDIR\NO-WAY-OUT-Installation.exe"`, p 0, p 0, i 0, i 0, p 0, w "$PLUGINSDIR", p r1, p r2) i .r3'
    ${If} $3 = 0
      MessageBox MB_OK|MB_ICONEXCLAMATION "Windows hat den Start der Installation verhindert. Oft ist das ein Virenschutz. Versuche es noch einmal oder spiele die Datei NoWayOut.html im Browser."
      SetErrorLevel 5
      Quit
    ${EndIf}
    System::Call '*$2(p .r4, p .r5, i, i)'
    System::Call 'user32::WaitForInputIdle(p r4, i 20000)'
    Sleep 400
    HideWindow
    System::Call 'kernel32::WaitForSingleObject(p r4, i -1)'
    System::Call 'kernel32::GetExitCodeProcess(p r4, *i .r0)'
    System::Call 'kernel32::CloseHandle(p r5)'
    System::Call 'kernel32::CloseHandle(p r4)'
    System::Free $1
    System::Free $2
  ${EndIf}
  Delete "$PLUGINSDIR\NO-WAY-OUT-Installation.exe"
  SetErrorLevel $0
  Quit
FunctionEnd

Section
  SetDetailsPrint textonly
  InitPluginsDir
  Call Ablauf
SectionEnd
