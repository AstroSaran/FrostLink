@echo off
setlocal
cd /d "%~dp0"
echo Checking the public DUSIB report. No local shift records are sent.
node.exe --use-system-ca refresh-board.js
if errorlevel 1 goto failed
node.exe build.js
if errorlevel 1 goto failed
echo Open Advanced mode, then Preview counts to review the report.
start "" "FrostLink.html"
exit /b 0
:failed
echo Update failed. Check your connection and use the last saved report.
pause
exit /b 1
