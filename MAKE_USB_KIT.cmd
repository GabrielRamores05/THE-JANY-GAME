@echo off
rem Builds a USB contingency kit: the whole program (works offline) + encrypted personal content + instructions.
rem Optional: MAKE_USB_KIT.cmd -Target E:\   (writes straight to the USB drive E:)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -UsbKit %*
