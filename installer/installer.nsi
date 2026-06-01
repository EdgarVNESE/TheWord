 ; TheWord NSIS Installer Script with License Key Validation
; Requires NSIS 3.x

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"

!addplugindir "plugins"
!include "license-check.nsh"

; Application Information
!define APP_NAME "TheWord"
!define APP_DISPLAY_NAME "Ho So Dia Chinh"
!define APP_VERSION "10.6.0"
!define APP_PUBLISHER "Product of BBCOIN. Developer: LuuTung0102"
!define APP_DESCRIPTION "Ho So Dia Chinh"
!define APP_EXE "TheWord.exe"

; Installer settings
Name "${APP_DISPLAY_NAME}"
OutFile "..\dist\HS Dia Chinh.exe"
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

; Finish page - run app and show readme
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Run ${APP_DISPLAY_NAME}"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Create Desktop Shortcut"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION CreateDesktopShortcut

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "..\LICENSE.txt"

; Custom License Key Page
Page custom LicenseKeyPage LicenseKeyPageLeave

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages
!insertmacro MUI_LANGUAGE "English"

; Installer Sections
Section "MainSection" SEC01
  SetOutPath "$INSTDIR"
  
  ; Add all application files here
  File /r "..\dist\win-unpacked\*.*"
  
  ; Create Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\${APP_DISPLAY_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_DISPLAY_NAME}\${APP_DISPLAY_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortcut "$SMPROGRAMS\${APP_DISPLAY_NAME}\Uninstall.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\Uninstall.exe" 0
  
  ; Desktop shortcut will be created by finish page checkbox
  
  ; Write registry keys
  WriteRegStr HKCU "Software\${APP_NAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\${APP_NAME}" "Version" "${APP_VERSION}"
  
  ; Write uninstaller
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  
  ; Add to Add/Remove Programs
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "DisplayName" "${APP_DISPLAY_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "DisplayIcon" "$INSTDIR\${APP_EXE}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "DisplayVersion" "${APP_VERSION}"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}" "NoRepair" 1
  
  ; Refresh icon cache to show new icon
  Call RefreshIconCache
SectionEnd

; Function to refresh Windows icon cache
Function RefreshIconCache
  DetailPrint "Refreshing icon cache..."
  
  ; Delete icon cache database files (Windows 7+)
  ${If} ${FileExists} "$LOCALAPPDATA\IconCache.db"
    Delete "$LOCALAPPDATA\IconCache.db"
  ${EndIf}
  
  ; Delete Windows 10/11 icon cache files
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache_*.db"
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\thumbcache_*.db"
  
  ; Notify Windows Shell to refresh icons
  System::Call 'shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  
  DetailPrint "Icon cache refreshed successfully"
FunctionEnd

; Function to create desktop shortcut
Function CreateDesktopShortcut
  CreateShortcut "$DESKTOP\${APP_DISPLAY_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
FunctionEnd

; Uninstaller Section
Section "Uninstall"
  ; Remove application files (exe và resources)
  Delete "$INSTDIR\${APP_EXE}"
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\Uninstall.exe"
  
  ; Remove user data (templates và config)
  RMDir /r "$INSTDIR\templates"
  RMDir /r "$INSTDIR\renderer"
  
  ; Remove install directory if empty
  RMDir "$INSTDIR"
  
  ; Remove shortcuts
  Delete "$DESKTOP\${APP_DISPLAY_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APP_DISPLAY_NAME}"
  
  ; Remove registry keys
  DeleteRegKey HKCU "Software\${APP_NAME}"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}"
  
  ; Remove application data in Roaming (storage and license)
  RMDir /r "$APPDATA\TheWord"
  
  ; Remove application data in Local (userData, cache, etc.)
  RMDir /r "$LOCALAPPDATA\TheWord"
SectionEnd
