@echo off
rem Stops the local GIFTQUEST game service.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -Stop
