@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo PindaAI 서버 시작 (끄려면 Ctrl+C)
node server.js
pause
