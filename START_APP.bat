@echo off
REM Start ComprehensionAI Application
REM This script opens two command windows - one for backend, one for frontend

echo Starting ComprehensionAI...
echo.
echo Opening Backend (Port 5000)...
start cmd /k "cd /d c:\Users\Vijayalaxmi\Desktop\sdmhack\sdmhack\backend && npm install && npm start"

timeout /t 3

echo Opening Frontend (Port 3000)...
start cmd /k "cd /d c:\Users\Vijayalaxmi\Desktop\sdmhack\sdmhack\frontend && npm install && npm start"

echo.
echo Both services are starting...
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Wait 2-3 minutes for npm to install dependencies, then open your browser.
pause
