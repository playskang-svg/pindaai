@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem PindaAI 서버 + Cloudflare 터널을 함께 시작 (PC 로그인 시 자동 실행용)
rem 이미 떠 있는 서버/터널이 있으면 먼저 종료
taskkill /f /fi "WINDOWTITLE eq PindaAI-Server*" >nul 2>&1
taskkill /f /fi "WINDOWTITLE eq PindaAI-Tunnel*" >nul 2>&1
start "PindaAI-Server" /min cmd /c "node server.js >> data\server.log 2>&1"
timeout /t 2 /nobreak >nul
start "PindaAI-Tunnel" /min cmd /c "tools\cloudflared.exe tunnel --config tools\tunnel.yml run >> data\tunnel.log 2>&1"
