@echo off
title Engineers Syndicate Website
echo Starting Engineers Syndicate API and Website...
cd /d "%~dp0..\engineers-syndicate-platform"
start "Syndicate API (Port 4000)" cmd /k "npm run dev:api"
timeout /t 3 /nobreak >nul
start "Syndicate Website (Port 5173)" cmd /k "npm run dev:web"
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"
echo Website is running at http://localhost:5173
pause
