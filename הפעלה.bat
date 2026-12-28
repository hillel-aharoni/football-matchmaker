@echo off
chcp 65001 >nul
title Football Matchmaker
cd /d "%~dp0"

echo ============================================================
echo    Football Matchmaker
echo ============================================================
echo.
echo   Preparing server on port 8000...

REM --- Free port 8000 if a previous server is still running ---
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  echo   Stopping a previous server instance (PID %%a)...
  taskkill /PID %%a /F >nul 2>&1
)

echo   Starting the server...
echo   Your browser will open at:  http://localhost:8000
echo.
echo   * Keep this window OPEN while using the site.
echo   * To stop: press Ctrl+C or close this window.
echo.

REM Open the default browser after a short delay (so the server is ready)
start "" /b cmd /c "timeout /t 3 >nul & explorer http://localhost:8000"

REM Run the server (try 'python', fall back to 'py')
python server.py
if errorlevel 1 py server.py

echo.
echo Server stopped. Your data is saved.
pause
