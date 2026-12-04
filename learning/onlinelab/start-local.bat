@echo off
cd /d "%~dp0"
where py >nul 2>&1
if %errorlevel%==0 (
  start "Color Light" http://localhost:8765/teacher.html
  py -m http.server 8765 --bind 127.0.0.1
) else (
  start "Color Light" http://localhost:8765/teacher.html
  python -m http.server 8765 --bind 127.0.0.1
)
pause
