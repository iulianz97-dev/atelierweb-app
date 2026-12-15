@echo off
chcp 65001 >nul
title Atelierul Web (Sans AI Edition) — Port 3051
color 0D
cd /d "%~dp0"

echo ============================================================
echo     ATELIERUL WEB - CLONA SANS AI (ANTI-AI SCRAPER FONT)
echo ============================================================
echo.
echo Pornire server local pe http://localhost:3051 ...
start "ATELIERUL_WEB_SANS_AI" cmd /k "node server.js"
timeout /t 2 /nobreak >nul
start http://localhost:3051
exit
