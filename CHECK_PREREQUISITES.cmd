@echo off
rem Checks this computer for everything the game needs (Node.js 24, Chrome, port, displays, audio, disk). Changes nothing.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\check-prereqs.ps1" %*
