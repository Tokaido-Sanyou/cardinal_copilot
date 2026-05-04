@echo off
setlocal

cd /d "%~dp0"

set "PORT=%~1"
if "%PORT%"=="" set "PORT=5173"

if /i "%PORT%"=="help" goto usage
if /i "%PORT%"=="--help" goto usage
if /i "%PORT%"=="-h" goto usage

for /f "delims=0123456789" %%A in ("%PORT%") do (
  if not "%%A"=="" goto usage
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required but was not found on PATH.
  echo Install Node.js, then run this script again.
  exit /b 1
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo npm.cmd is required but was not found on PATH.
  echo Install Node.js with npm, then run this script again.
  exit /b 1
)

if not exist "package.json" (
  echo package.json was not found in %CD%.
  echo Run this script from the cardinal_copilot project folder.
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm.cmd install
  if errorlevel 1 exit /b %errorlevel%
)

echo Starting Cardinal Copilot at http://127.0.0.1:%PORT%/
echo Press Ctrl+C to stop the server.
call npm.cmd run dev -- --port %PORT%
exit /b %errorlevel%

:usage
echo Usage:
echo   run.cmd
echo   run.cmd 5174
echo.
echo The optional argument is the local dev server port.
exit /b 1
