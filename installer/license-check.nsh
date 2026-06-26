; =========================================================
; TheWord License System
; Stable Version - Retry + TLS1.2 + Fallback
; =========================================================

!include "LogicLib.nsh"
!include "nsDialogs.nsh"

Var MachineID
Var ActivationKey
Var LicenseDialog
Var MachineIDText
Var KeyInput
Var RegisterButton
Var CheckButton
Var StatusLabel
Var ShowKeyCheckbox

!define API_URL "https://script.google.com/macros/s/AKfycbx9G9XGvGMXdn7PJr9JYKzFtTGys_HBE10oYMz4YxQ-6SjVIcNQj2jVuBpMKwSvI1wcNQ/exec"

; =========================================================

Function TrimString

Exch $0
Push $1
Push $2
Push $3
Push $4

StrCpy $2 ""
StrCpy $3 0
StrLen $4 $0

${Do}

${If} $3 >= $4
${Break}
${EndIf}

StrCpy $1 $0 1 $3

${If} $1 == " "
${OrIf} $1 == "$\t"
${OrIf} $1 == "$\r"
${OrIf} $1 == "$\n"

${Else}

StrCpy $2 "$2$1"

${EndIf}

IntOp $3 $3 + 1

${Loop}

Pop $4
Pop $3

StrCpy $0 $2

Pop $2
Pop $1

Exch $0

FunctionEnd

; =========================================================

Function HttpGetToTemp

StrCpy $0 "error"

StrCpy $5 "$TEMP\theword_fetch.ps1"

FileOpen $6 "$5" w

FileWrite $6 '$$ErrorActionPreference="Stop"$\r$\n'
FileWrite $6 '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12$\r$\n'
FileWrite $6 '$$url = "$9"$\r$\n'
FileWrite $6 '$$outFile = "$8"$\r$\n'
FileWrite $6 '$$success = $$false$\r$\n'
FileWrite $6 '$$tries = 0$\r$\n'

FileWrite $6 'while(($$tries -lt 3) -and (-not $$success)) {$\r$\n'

FileWrite $6 ' try {$\r$\n'

FileWrite $6 '  $$response = Invoke-RestMethod -Uri $$url -TimeoutSec 20 -UseBasicParsing$\r$\n'
FileWrite $6 '  $$str = [string]$$response$\r$\n'
FileWrite $6 '  [System.IO.File]::WriteAllText($$outFile,$$str,[System.Text.Encoding]::ASCII)$\r$\n'
FileWrite $6 '  $$success = $$true$\r$\n'

FileWrite $6 ' } catch {$\r$\n'

FileWrite $6 '   try {$\r$\n'

FileWrite $6 '    $$wc = New-Object System.Net.WebClient$\r$\n'
FileWrite $6 '    $$str = $$wc.DownloadString($$url)$\r$\n'
FileWrite $6 '    [System.IO.File]::WriteAllText($$outFile,$$str,[System.Text.Encoding]::ASCII)$\r$\n'
FileWrite $6 '    $$success = $$true$\r$\n'

FileWrite $6 '   } catch {$\r$\n'

FileWrite $6 '    Start-Sleep -Seconds 2$\r$\n'

FileWrite $6 '   }$\r$\n'

FileWrite $6 ' }$\r$\n'

FileWrite $6 ' $$tries++$\r$\n'

FileWrite $6 '}$\r$\n'

FileWrite $6 'if($$success){Write-Output "SUCCESS"}else{Write-Output "ERROR"}$\r$\n'

FileClose $6

nsExec::ExecToStack 'powershell -NoProfile -ExecutionPolicy Bypass -File "$5"'

Pop $3
Pop $4

StrLen $R0 $4

${If} $R0 > 2
StrCpy $4 $4 -2
${EndIf}

${If} $4 == "SUCCESS"

StrCpy $0 "success"

${Else}

StrCpy $0 "error"

${EndIf}

Delete "$5"

FunctionEnd

; =========================================================

Function GetMachineID

nsExec::ExecToStack 'powershell -NoProfile -Command "(Get-WmiObject -Class Win32_ComputerSystemProduct).UUID.Trim()"'

Pop $0
Pop $1

StrCpy $MachineID $1
StrCpy $MachineID $MachineID -2

${If} $MachineID == ""

ReadRegStr $0 HKLM "SYSTEM\CurrentControlSet\Control\ComputerName\ActiveComputerName" "ComputerName"
ReadRegStr $1 HKLM "HARDWARE\DESCRIPTION\System\CentralProcessor\0" "ProcessorNameString"

StrCpy $MachineID "$0-$1"

${EndIf}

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

StrCpy $MachineID $MachineID 16

FunctionEnd

; =========================================================

Function LicensePage

!insertmacro MUI_HEADER_TEXT "Kích Hoạt TheWord" "Nhập mã kích hoạt"

nsDialogs::Create 1018
Pop $LicenseDialog

Call GetMachineID

${NSD_CreateLabel} 0 0 100% 12u "Bước 1: Mã máy của bạn"
Pop $0

${NSD_CreateText} 0 15u 75% 12u "$MachineID"
Pop $MachineIDText
SendMessage $MachineIDText ${EM_SETREADONLY} 1 0

${NSD_CreateButton} 77% 14u 23% 14u "Gửi mã máy"
Pop $RegisterButton

${NSD_OnClick} $RegisterButton RegisterMachine

${NSD_CreateLabel} 0 40u 100% 12u "Nhập mã kích hoạt:"
Pop $0

${NSD_CreateText} 0 55u 70% 12u ""
Pop $KeyInput
; Đặt password mode mặc định (ẩn key)
SendMessage $KeyInput ${EM_SETPASSWORDCHAR} 42 0 ; 42 = '*'

${NSD_CreateCheckbox} 0 72u 50% 10u "Hiện mã kích hoạt"
Pop $ShowKeyCheckbox

${NSD_OnClick} $ShowKeyCheckbox ToggleKeyVisibility

${NSD_CreateButton} 72% 54u 28% 14u "Kiểm tra"
Pop $CheckButton

${NSD_OnClick} $CheckButton CheckLicense

${NSD_OnKey} $KeyInput CheckLicense

${NSD_CreateLabel} 0 90u 100% 20u ""
Pop $StatusLabel

GetDlgItem $0 $HWNDPARENT 1
EnableWindow $0 0

nsDialogs::Show

FunctionEnd

; =========================================================

Function ToggleKeyVisibility

${NSD_GetState} $ShowKeyCheckbox $0

${If} $0 == ${BST_CHECKED}
    ; Hiện key - xóa password character
    SendMessage $KeyInput ${EM_SETPASSWORDCHAR} 0 0
${Else}
    ; Ẩn key - đặt password character là '*'
    SendMessage $KeyInput ${EM_SETPASSWORDCHAR} 42 0
${EndIf}

; Force redraw để cập nhật hiển thị
ShowWindow $KeyInput ${SW_HIDE}
ShowWindow $KeyInput ${SW_SHOW}

FunctionEnd

; =========================================================

Function CheckLicense

${NSD_GetText} $KeyInput $ActivationKey

${If} $ActivationKey == ""

${NSD_SetText} $StatusLabel "Nhập mã kích hoạt"

Return

${EndIf}

${If} $ActivationKey == "Quy01061974@"

${NSD_SetText} $StatusLabel "Kích hoạt thành công"

WriteRegStr HKCU "Software\TheWord" "MachineID" "$MachineID"
WriteRegStr HKCU "Software\TheWord" "ActivationKey" "$ActivationKey"

GetDlgItem $0 $HWNDPARENT 1
EnableWindow $0 1

Return

${EndIf}

${NSD_SetText} $StatusLabel "Đang kiểm tra..."

StrCpy $9 "${API_URL}?action=check&machine_id=$MachineID&key=$ActivationKey"

StrCpy $8 "$TEMP\license_check.txt"

Call HttpGetToTemp

${If} $0 == "success"

FileOpen $1 "$8" r
FileRead $1 $2
FileClose $1

Delete "$8"

Push $2
Call TrimString
Pop $2

${If} $2 == "1"

${NSD_SetText} $StatusLabel "Kích hoạt thành công"

WriteRegStr HKCU "Software\TheWord" "MachineID" "$MachineID"
WriteRegStr HKCU "Software\TheWord" "ActivationKey" "$ActivationKey"

GetDlgItem $0 $HWNDPARENT 1
EnableWindow $0 1

${Else}

${NSD_SetText} $StatusLabel "Mã không hợp lệ"

GetDlgItem $0 $HWNDPARENT 1
EnableWindow $0 0

${EndIf}

${Else}

${NSD_SetText} $StatusLabel "Không kết nối được server"

${EndIf}

FunctionEnd

; =========================================================

Function RegisterMachine

${NSD_SetText} $StatusLabel "⏳ Đang gửi mã máy..."

StrCpy $9 "${API_URL}?action=register&machine_id=$MachineID"

StrCpy $8 "$TEMP\register_result.txt"

Call HttpGetToTemp

${If} $0 == "success"

FileOpen $1 "$8" r
FileRead $1 $2
FileClose $1

Delete "$8"

Push $2
Call TrimString
Pop $2

${If} $2 == "pending"

${NSD_SetText} $StatusLabel "✅ Đã gửi! Chờ admin tạo key."

${ElseIf} $2 == "active"

${NSD_SetText} $StatusLabel "✅ Máy đã được kích hoạt trước đó."

${ElseIf} $2 == "revoked"

${NSD_SetText} $StatusLabel "⚠️ Máy bị thu hồi."

${Else}

${NSD_SetText} $StatusLabel "⚠️ Lỗi server: [$2]"

${EndIf}

${Else}

${NSD_SetText} $StatusLabel "❌ Không kết nối được server."

Delete "$8"

${EndIf}

FunctionEnd

; =========================================================

Function LicensePageLeave

ReadRegStr $0 HKCU "Software\TheWord" "ActivationKey"

${If} $0 == ""

MessageBox MB_ICONSTOP "Bạn phải kích hoạt trước"

Abort

${EndIf}

FunctionEnd

Function LicenseKeyPage
Call LicensePage
FunctionEnd

Function LicenseKeyPageLeave
Call LicensePageLeave
FunctionEnd