@echo off
rem Imports a transfer file (*.gqtransfer) placed in this folder. The current state is backed up first.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launcher.ps1" -Title "THE JANY GAME" -TransferImport %*
