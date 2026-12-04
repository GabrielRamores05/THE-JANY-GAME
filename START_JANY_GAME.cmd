@echo off
rem GIFTQUEST one-click launcher: starts the local game service and opens Chrome at http://127.0.0.1:4222
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" %*
