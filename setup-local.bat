@echo off
rem Double-click to run setup-local.ps1
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-local.ps1"
