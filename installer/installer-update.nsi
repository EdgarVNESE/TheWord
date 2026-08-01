 ; TheWord NSIS Installer Script - UPDATE ONLY VERSION
; This version only updates application files, preserves user data
; Requires NSIS 3.x

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"

!addplugindir "plugins"
!include "license-check.nsh"

; Application Information
!define APP_NAME "TheWord"
!define APP_DISPLAY_NAME "Land file Trong Quy"
!define APP_VERSION "1.3.0"
!define APP_PUBLISHER "Product of BBCOIN. Developer: LuuTung0102"
!define APP_DESCRIPTION "Land file Trong Quy - UPDATE ONLY"
!define APP_EXE "TheWord.exe"
!define UPDATE_ONLY_MODE "true"

; Installer settings
Name "${APP_DISPLAY_NAME} - Update"
OutFile "..\dist\Land file Trong Quy - Update.exe"
InstallDir "$LOCALAPPDATA\${APP_NAME}"
InstallDirRegKey HKCU "Software\${APP_NAME}" "InstallDir"
RequestExecutionLevel user

; Modern UI Configuration
!define MUI_ABORTWARNINGq
!define MUI_ICON "..\icon.ico"
!define MUI_UNICON "..\icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "wizard.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_HEADERIMAGE_RIGHT

; Finish page - run app
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Run ${APP_DISPLAY_NAME}"

; Pages
!insertmacro MUI_PAGE_WELCOME

; Custom page to warn about UPDATE mode
Page custom UpdateWarningPage

!insertmacro MUI_PAGE_LICENSE "..\LICENSE.txt"

; Custom License Key Page
Page custom LicenseKeyPage LicenseKeyPageLeave

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; Languages
!insertmacro MUI_LANGUAGE "English"

; Variables
Var UpdateWarningDialog
Var UpdateWarningLabel

; Function to show update warning
Function UpdateWarningPage
  !insertmacro MUI_HEADER_TEXT "Update Mode - Important Notice" "This installer will preserve your user data"
  
  nsDialogs::Create 1018
  Pop $UpdateWarningDialog
  
  ${If} $UpdateWarningDialog == error
    Abort
  ${EndIf}
  
  ; Warning text
  ${NSD_CreateLabel} 0 0 100% 100u "⚠️ UPDATE MODE ⚠️$\r$\n$\r$\n\
This installer will:$\r$\n\
✅ Update application files and features$\r$\n\
✅ Preserve your land prices data (land_prices.json)$\r$\n\
✅ Preserve your measurement prices (measurement_prices.json)$\r$\n\
✅ Preserve your local storage settings$\r$\n$\r$\n\
Your existing data will NOT be overwritten.$\r$\n$\r$\n\
If you want to reset all data to defaults, use the FULL installer instead."
  Pop $UpdateWarningLabel
  
  nsDialogs::Show
FunctionEnd

; Installer Sections
Section "MainSection" SEC01
  SetOutPath "$INSTDIR"
  
  ; Check if application is already installed
  ReadRegStr $0 HKCU "Software\${APP_NAME}" "InstallDir"
  ${If} $0 == ""
    MessageBox MB_ICONEXCLAMATION|MB_OK "The application is not installed yet!$\r$\n$\r$\nPlease use the FULL installer first.$\r$\n$\r$\nThis UPDATE installer is only for upgrading existing installations."
    Abort
  ${EndIf}
  
  ; Set environment variable to enable UPDATE_ONLY_MODE
  System::Call 'Kernel32::SetEnvironmentVariable(t "UPDATE_ONLY_MODE", t "${UPDATE_ONLY_MODE}")'
  
  ; Backup critical user data files before updating
  ${If} ${FileExists} "$INSTDIR\renderer\config\land_prices.json"
    CopyFiles /SILENT "$INSTDIR\renderer\config\land_prices.json" "$TEMP\land_prices_backup.json"
    DetailPrint "Backed up land_prices.json"
  ${EndIf}
  
  ${If} ${FileExists} "$INSTDIR\renderer\config\measurement_prices.json"
    CopyFiles /SILENT "$INSTDIR\renderer\config\measurement_prices.json" "$TEMP\measurement_prices_backup.json"
    DetailPrint "Backed up measurement_prices.json"
  ${EndIf}
  
  ${If} ${FileExists} "$INSTDIR\renderer\config\local_storage.json"
    CopyFiles /SILENT "$INSTDIR\renderer\config\local_storage.json" "$TEMP\local_storage_backup.json"
    DetailPrint "Backed up local_storage.json"
  ${EndIf}
  
  ; Update all application files
  File /r "..\dist\win-unpacked\*.*"
  DetailPrint "Updated application files"
  
  ; Restore user data files
  ${If} ${FileExists} "$TEMP\land_prices_backup.json"
    CopyFiles /SILENT "$TEMP\land_prices_backup.json" "$INSTDIR\renderer\config\land_prices.json"
    Delete "$TEMP\land_prices_backup.json"
    DetailPrint "Restored land_prices.json"
  ${EndIf}
  
  ${If} ${FileExists} "$TEMP\measurement_prices_backup.json"
    CopyFiles /SILENT "$TEMP\measurement_prices_backup.json" "$INSTDIR\renderer\config\measurement_prices.json"
    Delete "$TEMP\measurement_prices_backup.json"
    DetailPrint "Restored measurement_prices.json"
  ${EndIf}
  
  ${If} ${FileExists} "$TEMP\local_storage_backup.json"
    CopyFiles /SILENT "$TEMP\local_storage_backup.json" "$INSTDIR\renderer\config\local_storage.json"
    Delete "$TEMP\local_storage_backup.json"
    DetailPrint "Restored local_storage.json"
  ${EndIf}
  
  ; Update version in registry
  WriteRegStr HKCU "Software\${APP_NAME}" "Version" "${APP_VERSION}"
  
  ; Update Add/Remove Programs
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "DisplayVersion" "${APP_VERSION}"
  
  ; Refresh icon cache
  Call RefreshIconCache
  
  DetailPrint "Update completed successfully - User data preserved"
SectionEnd

; Function to refresh Windows icon cache
Function RefreshIconCache
  DetailPrint "Refreshing icon cache..."
  
  ${If} ${FileExists} "$LOCALAPPDATA\IconCache.db"
    Delete "$LOCALAPPDATA\IconCache.db"
  ${EndIf}
  
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache_*.db"
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\thumbcache_*.db"
  
  System::Call 'shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  
  DetailPrint "Icon cache refreshed successfully"
FunctionEnd
