@echo off
title YukPilih - Stop Server
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [GAGAL] Node.js tidak ditemukan di PATH.
  pause
  exit /b 1
)

node scripts\stop.mjs
echo Tekan tombol apa saja untuk menutup jendela ini...
pause >nul
