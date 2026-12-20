@echo off
title YukPilih - Launcher (Modul C)
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [GAGAL] Node.js belum terpasang atau tidak ditemukan di PATH.
  echo         Pasang Node.js versi 22.13 atau lebih baru dari https://nodejs.org
  echo.
  pause
  exit /b 1
)

echo Menyiapkan dan menjalankan YukPilih...
node scripts\launch.mjs
if %errorlevel% neq 0 (
  echo.
  echo [GAGAL] YukPilih gagal dijalankan. Lihat pesan di atas atau data\server.log.
  pause
  exit /b 1
)

echo.
echo Tekan tombol apa saja untuk menutup jendela launcher (server tetap aktif)...
pause >nul
