@echo off
rem Creates a full backup (database + media) in data\backups.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -Backup
