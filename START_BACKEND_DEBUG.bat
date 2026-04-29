@echo off
REM Debug script to see what's happening with backend startup

echo ===== CHECKING NODE.JS =====
node --version
npm --version

echo.
echo ===== CHECKING DIRECTORIES =====
cd /d c:\Users\Vijayalaxmi\Desktop\sdmhack\sdmhack\backend
echo Current Directory:
cd

echo.
echo ===== CHECKING IF package.json EXISTS =====
if exist package.json (
    echo package.json found!
) else (
    echo ERROR: package.json NOT FOUND!
)

echo.
echo ===== INSTALLING DEPENDENCIES =====
npm install

echo.
echo ===== STARTING BACKEND =====
npm start

pause
