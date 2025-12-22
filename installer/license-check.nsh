; TheWord License Key Validation Script
; NSIS Custom Page for License Key Input

!include "LogicLib.nsh"
!include "nsDialogs.nsh"

Var Dialog
Var Label
Var LicenseKeyInput
Var LicenseKeyInputPassword
Var ShowKeyCheckbox
Var ErrorLabel
Var LicenseKey
Var IsValidKey
Var ShowKey

; Valid license keys (không có hạn sử dụng)
; Lưu ý: Keys phải viết HOA và thường để so sánh
!define VALID_KEY_1 "TW-ABCD-1234-5678-MASTER"
!define VALID_KEY_2 "TW-DEMO-TEST-FULL-ACCESS"
!define VALID_KEY_3 "TW-2024-PERM-ANENT-LICENS"
!define VALID_KEY_4 "TW-FULL-VERS-ION-2024"
!define VALID_KEY_5 "TW-PREM-IUM-LICE-NSE2024"

; Lowercase versions
!define VALID_KEY_1_LOWER "tw-abcd-1234-5678-master"
!define VALID_KEY_2_LOWER "tw-demo-test-full-access"
!define VALID_KEY_3_LOWER "tw-2024-perm-anent-licens"
!define VALID_KEY_4_LOWER "tw-full-vers-ion-2024"
!define VALID_KEY_5_LOWER "tw-prem-ium-lice-nse2024"

; Thêm các key khác tại đây
; !define VALID_KEY_6 "TW-XXXX-XXXX-XXXX-XXXXXX"

Function LicenseKeyPage
  !insertmacro MUI_HEADER_TEXT "License Activation" "Please enter License Key to continue installation"
  
  nsDialogs::Create 1018
  Pop $Dialog
  
  ${If} $Dialog == error
    Abort
  ${EndIf}
  
  ; Logo/Icon
  ${NSD_CreateLabel} 0 0 100% 30u "TheWord - Document Automation System"
  Pop $Label
  CreateFont $0 "Segoe UI" 14 700
  SendMessage $Label ${WM_SETFONT} $0 0
  
  ; Instruction text
  ${NSD_CreateLabel} 0 40u 100% 20u "Enter License Key to activate the software:"
  Pop $Label
  
  ; License key input (password - hidden by default)
  ${NSD_CreatePassword} 0 65u 85% 14u ""
  Pop $LicenseKeyInputPassword
  
  ; License key input (text - visible, hidden by default)
  ${NSD_CreateText} 0 65u 85% 14u ""
  Pop $LicenseKeyInput
  ShowWindow $LicenseKeyInput ${SW_HIDE}
  
  ; Show/Hide checkbox
  ${NSD_CreateCheckbox} 87% 65u 13% 14u "👁 Show"
  Pop $ShowKeyCheckbox
  ${NSD_OnClick} $ShowKeyCheckbox OnShowKeyToggle
  
  ; Help text
  ${NSD_CreateLabel} 0 85u 100% 20u "Format: TW-XXXX-XXXX-XXXX-XXXXXX"
  Pop $Label
  SetCtlColors $Label 0x808080 transparent
  
  ; Error label (hidden by default)
  ${NSD_CreateLabel} 0 110u 100% 20u ""
  Pop $ErrorLabel
  SetCtlColors $ErrorLabel 0xFF0000 transparent
  ShowWindow $ErrorLabel ${SW_HIDE}
  
  ; Demo keys section
  ${NSD_CreateLabel} 0 140u 100% 15u "Demo Keys (for testing):"
  Pop $Label
  CreateFont $0 "Segoe UI" 9 700
  SendMessage $Label ${WM_SETFONT} $0 0
  
  ${NSD_CreateLabel} 10u 160u 100% 12u "• ${VALID_KEY_1}"
  Pop $Label
  CreateFont $0 "Courier New" 8 400
  SendMessage $Label ${WM_SETFONT} $0 0
  
  ${NSD_CreateLabel} 10u 175u 100% 12u "• ${VALID_KEY_2}"
  Pop $Label
  SendMessage $Label ${WM_SETFONT} $0 0
  
  ${NSD_CreateLabel} 10u 190u 100% 12u "• ${VALID_KEY_3}"
  Pop $Label
  SendMessage $Label ${WM_SETFONT} $0 0
  
  nsDialogs::Show
FunctionEnd

; Toggle show/hide license key
Function OnShowKeyToggle
  Pop $0 ; Checkbox handle
  
  ${NSD_GetState} $ShowKeyCheckbox $ShowKey
  
  ${If} $ShowKey == ${BST_CHECKED}
    ; Copy text from password to text field
    ${NSD_GetText} $LicenseKeyInputPassword $LicenseKey
    ${NSD_SetText} $LicenseKeyInput $LicenseKey
    
    ; Show text field, hide password field
    ShowWindow $LicenseKeyInputPassword ${SW_HIDE}
    ShowWindow $LicenseKeyInput ${SW_SHOW}
    ${NSD_SetFocus} $LicenseKeyInput
  ${Else}
    ; Copy text from text to password field
    ${NSD_GetText} $LicenseKeyInput $LicenseKey
    ${NSD_SetText} $LicenseKeyInputPassword $LicenseKey
    
    ; Show password field, hide text field
    ShowWindow $LicenseKeyInput ${SW_HIDE}
    ShowWindow $LicenseKeyInputPassword ${SW_SHOW}
    ${NSD_SetFocus} $LicenseKeyInputPassword
  ${EndIf}
FunctionEnd

Function LicenseKeyPageLeave
  ; Get the entered key from visible field
  ${NSD_GetState} $ShowKeyCheckbox $ShowKey
  ${If} $ShowKey == ${BST_CHECKED}
    ${NSD_GetText} $LicenseKeyInput $LicenseKey
  ${Else}
    ${NSD_GetText} $LicenseKeyInputPassword $LicenseKey
  ${EndIf}
  
  ; Trim whitespace manually
  Push $LicenseKey
  Call Trim
  Pop $LicenseKey
  
  ; Validate the key (case insensitive)
  StrCpy $IsValidKey "0"
  
  ; Check uppercase versions
  ${If} $LicenseKey == "${VALID_KEY_1}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_2}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_3}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_4}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_5}"
    StrCpy $IsValidKey "1"
  ${EndIf}
  
  ; Check lowercase versions
  ${If} $LicenseKey == "${VALID_KEY_1_LOWER}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_2_LOWER}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_3_LOWER}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_4_LOWER}"
    StrCpy $IsValidKey "1"
  ${ElseIf} $LicenseKey == "${VALID_KEY_5_LOWER}"
    StrCpy $IsValidKey "1"
  ${EndIf}
  
  ; Check if valid
  ${If} $IsValidKey == "0"
    MessageBox MB_ICONEXCLAMATION|MB_OK "License Key không hợp lệ!$\n$\nKey bạn nhập: '$LicenseKey'$\n$\nVui lòng nhập key đúng để tiếp tục cài đặt."
    Abort
  ${Else}
    ; Save license key to file
    CreateDirectory "$APPDATA\TheWord"
    FileOpen $0 "$APPDATA\TheWord\license.key" w
    FileWrite $0 "$LicenseKey"
    FileClose $0
  ${EndIf}
FunctionEnd

; Trim function
Function Trim
  Exch $R1
  Push $R2
  
  StrCpy $R2 "$R1" 1
  StrCmp $R2 " " TrimLeft
  StrCmp $R2 "$\r" TrimLeft
  StrCmp $R2 "$\n" TrimLeft
  StrCmp $R2 "$\t" TrimLeft
  Goto TrimRight
  
  TrimLeft:
    StrCpy $R1 "$R1" "" 1
    StrCpy $R2 "$R1" 1
    StrCmp $R2 " " TrimLeft
    StrCmp $R2 "$\r" TrimLeft
    StrCmp $R2 "$\n" TrimLeft
    StrCmp $R2 "$\t" TrimLeft
  
  TrimRight:
    StrCpy $R2 "$R1" 1 -1
    StrCmp $R2 " " TrimRight2
    StrCmp $R2 "$\r" TrimRight2
    StrCmp $R2 "$\n" TrimRight2
    StrCmp $R2 "$\t" TrimRight2
    Goto Done
  
  TrimRight2:
    StrCpy $R1 "$R1" -1
    Goto TrimRight
  
  Done:
    Pop $R2
    Exch $R1
FunctionEnd


