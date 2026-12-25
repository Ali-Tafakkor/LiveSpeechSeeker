@echo off
setlocal
cd /d "%~dp0"
if exist "..\.runtime\python.exe" (
  "..\.runtime\python.exe" -B serve.py --open
) else (
  py -3 -B serve.py --open
)
if errorlevel 1 pause
