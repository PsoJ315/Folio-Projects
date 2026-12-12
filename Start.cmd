@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or later, then reopen Start.cmd.
  pause
  exit /b 1
)
node server.mjs --open
pause
