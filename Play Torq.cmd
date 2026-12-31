@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (
  echo Install Node.js 24 and try again.
  pause
  exit /b 1
)
if not exist "node_modules\three\build\three.module.js" (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
setlocal
set PORT=43185
if /i "%~1"=="thar" (
  node launch.js thar
) else (
  node launch.js
)
if errorlevel 1 pause
endlocal
