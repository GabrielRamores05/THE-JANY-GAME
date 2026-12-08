@echo off
rem GIFTQUEST one-click launcher: starts the local game service and opens the game in Chrome (the player only; use OPEN_EDITOR to change the game)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" %*
