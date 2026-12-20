@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 goto portable
if not exist node_modules\leaflet\dist\leaflet.js (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 goto portable
)
title FrostLink - Local dispatch
echo Launching FrostLink. Keep this window open while the desk is in use.
echo Press Ctrl+C here to stop the local server.
node.exe --use-system-ca desktop.js
if errorlevel 1 goto portable
exit /b 0
:portable
if exist FrostLink.html (start "" "FrostLink.html") else (echo Requires Node 24 and npm dependencies. & pause)
