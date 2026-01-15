; TheWord License Check Script for NSIS Installer
; Kiểm tra license trước khi cài đặt

!include "LogicLib.nsh"
!include "nsDialogs.nsh"

Var MachineID
Var ActivationKey
Var LicenseDialog
Var MachineIDText
Var KeyInput
Var RegisterButton
Var CheckButton
Var CopyButton
Var StatusLabel

; ===== CẤU HÌNH API URL =====
; Thay URL này bằng Web app URL từ Google Sheets Apps Script
!define API_URL "https://script.google.com/macros/s/AKfycbyquvaQTsEQO0wgcjOsrGtEfbs0qJZJipAZ3JQTXRKOwwjA3UMAIWwrElP9DAR3RokOPw/exec"
; ============================

; Helper function: Trim all whitespace from string (spaces, tabs, newlines, carriage returns)
Function TrimString
  Exch $0 ; Input string
  Push $1 ; Temp char
  Push $2 ; Result string
  Push $3 ; Index
  Push $4 ; String length
  
  StrCpy $2 "" ; Result
  StrCpy $3 0  ; Index
  StrLen $4 $0 ; Length
  
  ${Do}
    ${If} $3 >= $4
      ${Break}
    ${EndIf}
    
    StrCpy $1 $0 1 $3 ; Get char at index
    
    ; Skip whitespace characters (space, tab, newline, carriage return)
    ${If} $1 == " "
    ${OrIf} $1 == "$\t"
    ${OrIf} $1 == "$\r"
    ${OrIf} $1 == "$\n"
      ; Skip this character
    ${Else}
      StrCpy $2 "$2$1" ; Append to result
    ${EndIf}
    
    IntOp $3 $3 + 1
  ${Loop}
  
  Pop $4
  Pop $3
  StrCpy $0 $2
  Pop $2
  Pop $1
  Exch $0 ; Return trimmed string
FunctionEnd

; Helper: attempt HTTP GET using PowerShell
Function HttpGetToTemp
  ; Expect: $9 = URL, $8 = destination file path
  StrCpy $0 "error"

  ; Create PowerShell script that saves directly to file
  StrCpy $5 "$TEMP\theword_fetch.ps1"
  FileOpen $6 "$5" w
  FileWrite $6 '$$ProgressPreference = "SilentlyContinue"$\r$\n'
  FileWrite $6 '$$url = "$9"$\r$\n'
  FileWrite $6 '$$outFile = "$8"$\r$\n'
  FileWrite $6 'try {$\r$\n'
  FileWrite $6 '  $$response = Invoke-RestMethod -Uri $$url -TimeoutSec 10 -UseBasicParsing -ErrorAction Stop$\r$\n'
  FileWrite $6 '  $$str = [string]$$response$\r$\n'
  FileWrite $6 '  [System.IO.File]::WriteAllText($$outFile, $$str, [System.Text.Encoding]::ASCII)$\r$\n'
  FileWrite $6 '  Write-Output "SUCCESS"$\r$\n'
  FileWrite $6 '} catch {$\r$\n'
  FileWrite $6 '  Write-Output "ERROR"$\r$\n'
  FileWrite $6 '}$\r$\n'
  FileClose $6

  ; Execute PowerShell script
  nsExec::ExecToStack 'powershell -NoProfile -ExecutionPolicy Bypass -File "$5"'
  Pop $3 ; exit code
  Pop $4 ; output (SUCCESS or ERROR)
  
  ; Trim whitespace from end
  StrLen $R0 $4
  ${If} $R0 > 2
    StrCpy $4 $4 -2
  ${EndIf}
  
  ${If} $4 == "SUCCESS"
    StrCpy $0 "success"
    ; Read the file to get response for logging
    FileOpen $6 "$8" r
    FileRead $6 $4
    FileClose $6
  ${Else}
    StrCpy $0 "error"
    StrCpy $4 "PowerShell execution failed"
  ${EndIf}

  ; Clean up
  Delete "$5"

  ; Logging
  Push $8
  Push $9
  FileOpen $7 "$TEMP\theword_api_debug.txt" a
  FileWrite $7 "========================================$\r$\n"
  FileWrite $7 "URL: $9$\r$\n"
  FileWrite $7 "RESULT: $0$\r$\n"
  FileWrite $7 "RESPONSE: "
  StrCpy $R1 $4 500
  FileWrite $7 "$R1$\r$\n"
  FileWrite $7 "========================================$\r$\n$\r$\n"
  FileClose $7
  Pop $9
  Pop $8
FunctionEnd

; Function để tạo Machine ID
Function GetMachineID
  ; Try SMBIOS UUID first (shorter and unique)
  ; Use PowerShell to get UUID trimmed
  nsExec::ExecToStack 'powershell -NoProfile -Command "(Get-WmiObject -Class Win32_ComputerSystemProduct).UUID.Trim()"'
  Pop $0 ; exit code (ignored)
  Pop $1 ; output (UUID or empty)
  StrCpy $MachineID $1
  ; Trim newline(s) left by nsExec
  StrCpy $MachineID $MachineID -2

  ; If SMBIOS UUID not available, fallback to ComputerName-ProcessorName
  ${If} $MachineID == ""
    ReadRegStr $0 HKLM "SYSTEM\CurrentControlSet\Control\ComputerName\ActiveComputerName" "ComputerName"
    ReadRegStr $1 HKLM "HARDWARE\DESCRIPTION\System\CentralProcessor\0" "ProcessorNameString"
    StrCpy $MachineID "$0-$1"
  ${EndIf}

  ; Normalize: remove dashes (simple loop)
  StrCpy $2 ""
  StrCpy $3 0
  StrLen $4 $MachineID
  ${Do}
    StrCpy $5 $MachineID 1 $3
    ${If} $5 != "-"
      StrCpy $2 "$2$5"
    ${EndIf}
    IntOp $3 $3 + 1
  ${LoopWhile} $3 < $4
  StrCpy $MachineID $2

  ; Shorten to 16 chars to keep ID compact (still sufficiently unique)
  StrCpy $MachineID $MachineID 16
FunctionEnd

; Custom page để nhập license
Function LicensePage
  !insertmacro MUI_HEADER_TEXT "Kích Hoạt TheWord" "Gửi mã máy và nhập mã kích hoạt"
  
  nsDialogs::Create 1018
  Pop $LicenseDialog
  
  ${If} $LicenseDialog == error
    Abort
  ${EndIf}
  
  ; Lấy Machine ID
  Call GetMachineID
  
  ; Label "Mã máy của bạn:"
  ${NSD_CreateLabel} 0 0 100% 12u "Bước 1: Mã máy của bạn"
  Pop $0
  
  ; TextBox hiển thị Machine ID (read-only but selectable)
  ${NSD_CreateText} 0 15u 70% 12u "$MachineID"
  Pop $MachineIDText
  SendMessage $MachineIDText ${EM_SETREADONLY} 1 0
  
  ; Button "Gửi mã máy"
  ${NSD_CreateButton} 72% 14u 14% 14u "Gửi mã máy"
  Pop $RegisterButton
  ${NSD_OnClick} $RegisterButton RegisterMachine

  ; Button "Sao chép mã máy" (mở file tạm chứa mã để dễ copy)
  ${NSD_CreateButton} 86% 14u 14% 14u "Sao chép"
  Pop $CopyButton
  ${NSD_OnClick} $CopyButton CopyMachineID
  
  ; Label "Nhập mã kích hoạt:"
  ${NSD_CreateLabel} 0 40u 100% 12u "Bước 2: Nhập mã kích hoạt (nhận từ admin)"
  Pop $0
  
  ; TextBox nhập key
  ${NSD_CreateText} 0 55u 70% 12u ""
  Pop $KeyInput
  
  ; Button "Kiểm tra"
  ${NSD_CreateButton} 72% 54u 28% 14u "Kiểm tra"
  Pop $CheckButton
  ${NSD_OnClick} $CheckButton CheckLicense
  
  ; Label hiển thị trạng thái
  ${NSD_CreateLabel} 0 75u 100% 40u ""
  Pop $StatusLabel
  
  ; Hướng dẫn
  ${NSD_CreateLabel} 0 120u 100% 30u "Hướng dẫn:$\n1. Bấm 'Gửi mã máy' để gửi yêu cầu kích hoạt$\n2. Chờ admin tạo mã kích hoạt (kiểm tra email/chat)$\n3. Nhập mã kích hoạt và bấm 'Kiểm tra'"
  Pop $0
  
  ; Disable nút Next ban đầu
  GetDlgItem $0 $HWNDPARENT 1
  EnableWindow $0 0
  
  nsDialogs::Show
FunctionEnd

; Function gửi Machine ID lên server (register)
Function RegisterMachine
  ${NSD_SetText} $StatusLabel "⏳ Đang kết nối server... (timeout 10s)"

  ; Prepare URL and dest
  StrCpy $9 "${API_URL}?action=register&machine_id=$MachineID"
  StrCpy $8 "$TEMP\register_result.txt"
  Call HttpGetToTemp
  ; Result in $0 (success/error)
  ${If} $0 == "success"
    ; Đọc response
    FileOpen $1 "$8" r
    FileRead $1 $2
    FileClose $1
    Delete "$8"
    
    ; Trim ALL whitespace (spaces, newlines, carriage returns)
    Push $2
    Call TrimString
    Pop $2

    ${If} $2 == "pending"
      ${NSD_SetText} $StatusLabel "✅ Đã gửi mã máy thành công!$\nVui lòng chờ admin tạo mã kích hoạt.$\nSau đó nhập mã ở bước 2."
    ${ElseIf} $2 == "active"
      ${NSD_SetText} $StatusLabel "✅ Mã máy đã được kích hoạt trước đó!$\nVui lòng nhập mã kích hoạt ở bước 2."
    ${ElseIf} $2 == "revoked"
      ${NSD_SetText} $StatusLabel "⚠️ Mã máy này đã bị thu hồi.$\nVui lòng liên hệ admin."
      GetDlgItem $0 $HWNDPARENT 1
      EnableWindow $0 0
    ${Else}
      ${NSD_SetText} $StatusLabel "⚠️ Response không hợp lệ: [$2]$\nThử lại hoặc dùng 'Sao chép' để gửi mã cho admin."
    ${EndIf}
  ${Else}
    ${NSD_SetText} $StatusLabel "❌ Không kết nối được server (timeout hoặc lỗi mạng).$\n$\nVui lòng:$\n1. Kiểm tra kết nối internet$\n2. Bấm 'Sao chép' và gửi mã cho admin qua email/chat$\n3. Thử lại sau khi có internet$\n$\nLog: $TEMP\theword_api_debug.txt"
  ${EndIf}
FunctionEnd

; Function mở file tạm chứa Machine ID để dễ copy
Function CopyMachineID
  FileOpen $0 "$TEMP\machine_id.txt" w
  FileWrite $0 "$MachineID"
  FileClose $0
  ExecShell open "$TEMP\machine_id.txt"
  ${NSD_SetText} $StatusLabel "📋 Đã mở file chứa mã máy.$\nGửi mã này cho admin để nhận key."
FunctionEnd

; Function kiểm tra license với web
Function CheckLicense
  ; Lấy key từ input
  ${NSD_GetText} $KeyInput $ActivationKey
  
  ; Validate key không rỗng
  ${If} $ActivationKey == ""
    ${NSD_SetText} $StatusLabel "❌ Vui lòng nhập mã kích hoạt"
    Return
  ${EndIf}
  
  ${NSD_SetText} $StatusLabel "⏳ Đang kiểm tra... (timeout 10s)"
  
  ; Prepare URL and dest
  StrCpy $9 "${API_URL}?action=check&machine_id=$MachineID&key=$ActivationKey"
  StrCpy $8 "$TEMP\license_check.txt"
  Call HttpGetToTemp
  ${If} $0 == "success"
    ; Read response
    FileOpen $1 "$8" r
    FileRead $1 $2
    FileClose $1
    Delete "$8"
    
    ; Trim ALL whitespace
    Push $2
    Call TrimString
    Pop $2

    ; Handle responses
    ${If} $2 == "1"
      ${NSD_SetText} $StatusLabel "✅ Kích hoạt thành công!$\nBấm Next để tiếp tục cài đặt."
      WriteRegStr HKCU "Software\TheWord" "MachineID" "$MachineID"
      WriteRegStr HKCU "Software\TheWord" "ActivationKey" "$ActivationKey"
      ; Get current timestamp using PowerShell
      nsExec::ExecToStack 'powershell -NoProfile -Command "Get-Date -Format \"yyyy-MM-dd HH:mm:ss\""'
      Pop $3
      Pop $4
      StrCpy $4 $4 -2
      WriteRegStr HKCU "Software\TheWord" "ActivatedAt" "$4"
      GetDlgItem $0 $HWNDPARENT 1
      EnableWindow $0 1
    ${ElseIf} $2 == "0"
      ${NSD_SetText} $StatusLabel "❌ Mã kích hoạt không hợp lệ hoặc không khớp với mã máy.$\nVui lòng kiểm tra lại hoặc liên hệ admin."
      GetDlgItem $0 $HWNDPARENT 1
      EnableWindow $0 0
    ${ElseIf} $2 == "revoked"
      ${NSD_SetText} $StatusLabel "⚠️ Mã này đã bị thu hồi.$\nVui lòng liên hệ admin."
      GetDlgItem $0 $HWNDPARENT 1
      EnableWindow $0 0
    ${Else}
      ${NSD_SetText} $StatusLabel "❌ Response không hợp lệ: [$2]$\nVui lòng thử lại hoặc liên hệ admin."
      GetDlgItem $0 $HWNDPARENT 1
      EnableWindow $0 0
    ${EndIf}
  ${Else}
    ${NSD_SetText} $StatusLabel "❌ Không kết nối được server.$\n$\nVui lòng:$\n1. Kiểm tra kết nối internet$\n2. Thử lại sau vài giây$\n3. Liên hệ admin nếu vẫn lỗi$\n$\nLog: $TEMP\theword_api_debug.txt"
    GetDlgItem $0 $HWNDPARENT 1
    EnableWindow $0 0
  ${EndIf}
FunctionEnd

; Function leave - validate trước khi next
Function LicensePageLeave
  ; Kiểm tra đã activate chưa (đọc từ HKCU)
  ReadRegStr $0 HKCU "Software\TheWord" "ActivationKey"
  
  ${If} $0 == ""
    MessageBox MB_OK|MB_ICONEXCLAMATION "Vui lòng kích hoạt trước khi tiếp tục!"
    Abort
  ${EndIf}
FunctionEnd

; Wrapper functions for compatibility with installer.nsi
Function LicenseKeyPage
  Call LicensePage
FunctionEnd

Function LicenseKeyPageLeave
  Call LicensePageLeave
FunctionEnd
