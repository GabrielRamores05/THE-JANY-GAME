@echo off
rem GIFTQUEST editor: starts the local game service and opens the editor (to change the game, not to play it)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -Editor %*
