@echo off
cd /d "%~dp0"
GrooveLibrary.exe
if errorlevel 1 pause
