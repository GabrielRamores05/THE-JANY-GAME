@echo off
rem GIFTQUEST launcher in LAN mode: the game is also reachable from other devices on the same network (same Wi-Fi).
rem Run STOP_JANY_GAME first if the game is already running, so it restarts in LAN mode.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -Lan %*
