@echo off
cd /d "%~dp0"
title System Center - Al Maher Academy
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3001" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
start /min "Al-Maher Server" node server/index.js
timeout /t 1 /nobreak >nul
start "" http://localhost:3001
