@echo off
chcp 65001 >nul
title Atelierul Web — Port 3050
color 0B
cd /d "%~dp0"

echo ============================================================
echo        ATELIERUL WEB - LANDING (/) & STUDIO (/studio)
echo ============================================================
echo.
echo Pornire server local pe http://localhost:3050 ...
start "ATELIERUL_WEB_SERVER" cmd /k "node server.js"
timeout /t 2 /nobreak >nul
start http://localhost:3050/studio
exit
