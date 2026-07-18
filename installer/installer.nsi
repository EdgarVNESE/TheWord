 ; TheWord NSIS Installer Script with License Key Validation
; Requires NSIS 3.x

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"

!addplugindir "plugins"
!include "license-check.nsh"

; Application Information
!define APP_NAME "TheWord"
!define APP_DISPLAY_NAME "Land file Trong Quy"
!define APP_VERSION "1.1.0"
!define APP_PUBLISHER "Product of BBCOIN. Developer: LuuTung0102"
!define APP_DESCRIPTION "Land file Trong Quy"
!define APP_EXE "TheWord.exe"

; Installer settings
Name "${APP_DISPLAY_NAME}"
OutFile "..\dist\Land file Trong Quy.exe"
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

; Custom Data Folder Page
Page custom DataFolderPage DataFolderPageLeave

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages
!insertmacro MUI_LANGUAGE "English"

; Variables
Var DataFolderDrive
Var DataFolderDialog
Var DataFolderLabel
Var DataFolderDriveList

; Installer Sections
Section "MainSection" SEC01
  SetOutPath "$INSTDIR"
  
  ; Add all application files here
  File /r "..\dist\win-unpacked\*.*"
  
  ; Construct the full path for data folder
  StrCpy $0 "$DataFolderDrive"
  StrCpy $0 "$0Ho So Dia Chinh"
  
  ; Create "Ho So Dia Chinh" folder on selected drive
  CreateDirectory "$0"
  DetailPrint "Created data folder: $0"
  
  ; Create TheWord folder in APPDATA (Roaming) - same as Electron userData
  CreateDirectory "$APPDATA\TheWord"
  
  ; Delete old settings file if exists (to ensure we write new one)
  Delete "$APPDATA\TheWord\base-folder-settings.json"
  
  ; Save the data folder path to app settings
  ; Replace \ with \\ for JSON
  Push $0
  Push "\"
  Push "\\"
  Call StrReplace
  Pop $1
  
  ; Write JSON file to APPDATA (Roaming) not LOCALAPPDATA
  FileOpen $2 "$APPDATA\TheWord\base-folder-settings.json" w
  FileWrite $2 '{"baseFolder":"$1"}'
  FileClose $2
  DetailPrint "Saved base folder settings: $1"
  DetailPrint "Settings file location: $APPDATA\TheWord\base-folder-settings.json"
  
  ; Also save to registry as backup
  WriteRegStr HKCU "Software\${APP_NAME}" "BaseFolderPath" "$0"
  
  ; Create Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\${APP_DISPLAY_NAME}"
  CreateShortcut "$SMPROGRAMS\${APP_DISPLAY_NAME}\${APP_DISPLAY_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortcut "$SMPROGRAMS\${APP_DISPLAY_NAME}\Uninstall.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\Uninstall.exe" 0
  
  ; Desktop shortcut will be created by finish page checkbox
  
  ; Write registry keys
  WriteRegStr HKCU "Software\${APP_NAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\${APP_NAME}" "Version" "${APP_VERSION}"
  WriteRegStr HKCU "Software\${APP_NAME}" "DataFolder" "$0"
  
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

; Function to show data folder selection page
Function DataFolderPage
  !insertmacro MUI_HEADER_TEXT "Select the drive to save the file" "Select the drive to create the 'Ho So Dia Chinh' folder."
  
  nsDialogs::Create 1018
  Pop $DataFolderDialog
  
  ${If} $DataFolderDialog == error
    Abort
  ${EndIf}
  
  ; Initialize default drive
  ${If} $DataFolderDrive == ""
    StrCpy $DataFolderDrive "D:\"
  ${EndIf}
  
  ; Label
  ${NSD_CreateLabel} 0 0 100% 24u "Select the drive to create the file storage folder. The folder will be created at: [Drive]\Ho So Dia Chinh"
  Pop $DataFolderLabel
  
  ; Drive selection dropdown
  ${NSD_CreateDropList} 0 30u 100% 12u ""
  Pop $DataFolderDriveList
  
  ; Populate with available drives
  ${GetDrives} "HDD" "PopulateDrives"
  
  ; Set default selection
  ${NSD_CB_SelectString} $DataFolderDriveList $DataFolderDrive
  
  nsDialogs::Show
FunctionEnd

; Callback function to populate drives
Function PopulateDrives
  ${NSD_CB_AddString} $DataFolderDriveList "$9"
  Push $0
FunctionEnd

; Function to validate and save data folder selection
Function DataFolderPageLeave
  ${NSD_GetText} $DataFolderDriveList $DataFolderDrive
  
  ; Remove trailing backslash if present for consistency
  StrCpy $0 $DataFolderDrive 1 -1
  ${If} $0 == "\"
    StrLen $1 $DataFolderDrive
    IntOp $1 $1 - 1
    StrCpy $DataFolderDrive $DataFolderDrive $1
  ${EndIf}
  
  ; Add backslash
  StrCpy $DataFolderDrive "$DataFolderDrive\"
  
  DetailPrint "Selected data folder drive: $DataFolderDrive"
FunctionEnd

; Function to create desktop shortcut
Function CreateDesktopShortcut
  CreateShortcut "$DESKTOP\${APP_DISPLAY_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
FunctionEnd

; String replace function for JSON escaping
Function StrReplace
  Exch $R0 ; Replacement string
  Exch
  Exch $R1 ; String to find
  Exch 2
  Exch $R2 ; Source string
  Push $R3
  Push $R4
  Push $R5
  StrLen $R4 $R1
  StrCpy $R3 0
  loop:
    StrCpy $R5 $R2 $R4 $R3
    StrCmp $R5 $R1 found
    StrCmp $R5 "" done
    IntOp $R3 $R3 + 1
    Goto loop
  found:
    StrCpy $R5 $R2 $R3
    IntOp $R3 $R3 + $R4
    StrCpy $R2 $R2 "" $R3
    StrCpy $R2 $R5$R0$R2
    StrLen $R5 $R0
    IntOp $R3 $R3 + $R5
    IntOp $R3 $R3 - $R4
    Goto loop
  done:
    StrCpy $R0 $R2
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Pop $R1
    Exch $R0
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
