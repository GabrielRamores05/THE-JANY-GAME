@echo off
rem Creates ONE transfer file with all personal content (database, media, private files) for moving to another PC. Copy it by USB, never via GitHub.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -TransferExport %*
